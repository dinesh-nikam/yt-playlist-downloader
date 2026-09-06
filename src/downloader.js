'use strict'

const path = require('path')
const youtubedl = require('youtube-dl-exec')
const { AppError, DependencyError, DownloadError } = require('./errors')

const OUTPUT_TEMPLATE = '%(playlist_index)03d - %(title)s.%(ext)s'
const SINGLE_TEMPLATE = '%(title)s.%(ext)s'

const FORMAT_FLAGS = {
  'best-mp4': { format: 'bv*[ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' },
  '1080p': { format: 'bv[height<=1080][ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' },
  '720p': { format: 'bv[height<=720][ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' },
  'mp3': { extractAudio: true, audioFormat: 'mp3', audioQuality: 0 },
  'webm': { format: 'bv*[ext=webm]+ba[ext=webm]/webm', mergeOutputFormat: 'webm' },
  'm4a': { extractAudio: true, audioFormat: 'm4a' },
  'original': { format: 'bv+ba/b' }
}

const COMMON_FLAGS = {
  restrictFilenames: true,
  noOverwrites: true,
  ignoreErrors: true,
  retries: 10,
  socketTimeout: 30
}

function normalizeFormat(format) {
  if (format === 'mp4') return 'best-mp4'
  return format
}

function buildFlags(format, outputDir, mode = 'playlist') {
  const id = normalizeFormat(format)
  const flags = FORMAT_FLAGS[id]
  if (!flags) {
    throw new DownloadError(`Unsupported format: ${format}. Available: ${Object.keys(FORMAT_FLAGS).join(', ')}`)
  }
  const template = mode === 'single' ? SINGLE_TEMPLATE : OUTPUT_TEMPLATE
  return { ...COMMON_FLAGS, ...flags, output: path.join(outputDir, template) }
}

async function checkDependencies() {
  try {
    await new Promise((resolve, reject) => {
      const proc = youtubedl.exec('https://www.youtube.com/watch?v=dQw4w9WgXcQ', { simulate: true, dumpSingleJson: true })
      proc.on('error', reject)
      proc.then(
        () => resolve(),
        (err) => {
          if (err && err.code === 'ENOENT') {
            reject(new DependencyError('yt-dlp binary not found.', 'yt-dlp'))
          } else {
            resolve()
          }
        }
      )
      setTimeout(() => { proc.kill('SIGTERM'); resolve() }, 8000)
    })
  } catch (e) {
    if (e instanceof DependencyError) throw e
  }

  try {
    const { execSync } = require('child_process')
    execSync('ffmpeg -version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    throw new DependencyError(
      'FFmpeg is not installed or not available in PATH. Install FFmpeg and ensure it is accessible.',
      'ffmpeg'
    )
  }
}

async function fetchPlaylistMetadata(playlistUrl) {
  const result = await youtubedl(playlistUrl, {
    flatPlaylist: true,
    dumpSingleJson: true,
    simulate: true,
    ignoreErrors: true
  })

  const entries = (result.entries || []).map((entry, i) => ({
    id: entry.id,
    title: entry.title || '(Untitled)',
    playlistIndex: i + 1,
    status: 'pending'
  }))

  return {
    title: result.title || 'Unknown Playlist',
    entries
  }
}

function parseProgressLine(line) {
  // Match: [download]  72.5% of 1.20MiB at  512.00B/s ETA 00:00:03
  const match = line.match(/\[download\]\s+([\d.]+)%\s+of\s+[\d.]+\w+\s+at\s+([\d.]+\w+\/s)\s+ETA\s+(\d{2}:\d{2}:\d{2})/i)
  if (!match) return null

  const percent = parseFloat(match[1])
  const speedStr = match[2]
  const etaParts = match[3].split(':').map(Number)
  const eta = etaParts[0] * 3600 + etaParts[1] * 60 + etaParts[2]

  const speed = parseSpeed(speedStr)
  return { percent, speed, eta }
}

function parseDestinationLine(line) {
  const match = line.match(/\[(?:download|ExtractAudio)\]\s+Destination:\s+(?:(\d+)\s*-\s*)?(.+)/)
  if (!match) return null
  const title = match[2].replace(/\.[^.]+$/, '').trim()
  const playlistIndex = match[1] ? parseInt(match[1], 10) : null
  return { playlistIndex, title }
}

function parseErrorLine(line, indexById) {
  const match = line.match(/ERROR:\s*\[youtube\]\s+([A-Za-z0-9_-]{11})\s*:\s*(.+)/i)
  if (!match) return null

  const [, videoId, reason] = match
  const meta = indexById.get(videoId)
  return {
    id: videoId,
    title: meta ? meta.title : '(Unknown)',
    playlistIndex: meta ? meta.playlistIndex : null,
    reason: reason.trim()
  }
}

function parseItemLine(line) {
  const match = line.match(/\[download\]\s+Downloading\s+item\s+(\d+)\s+of\s+\d+/i)
  if (!match) return null
  return { currentItem: parseInt(match[1], 10) }
}

function parseSpeed(speedStr) {
  const match = speedStr.match(/([\d.]+)\s*(B\/s|KiB\/s|MiB\/s|GiB\/s)/i)
  if (!match) return 0
  const value = parseFloat(match[1])
  const unit = (match[2] || 'B/s').toLowerCase()
  const multipliers = { 'b/s': 1, 'kib/s': 1024, 'mib/s': 1024 * 1024, 'gib/s': 1024 * 1024 * 1024 }
  return value * (multipliers[unit] || 1)
}

function downloadPlaylist(playlistUrl, format, outputDir, options = {}) {
  const {
    signal,
    onStdout,
    onStderr,
    onPlaylistInfo,
    onItemStart,
    onItemProgress,
    onItemComplete,
    onItemFailed
  } = options

  return (async () => {
    const flags = buildFlags(format, outputDir)

    const meta = await fetchPlaylistMetadata(playlistUrl)
    const total = meta.entries.length
    const indexById = new Map(
      meta.entries.map((e) => [e.id, { playlistIndex: e.playlistIndex, title: e.title }])
    )

    if (onPlaylistInfo) onPlaylistInfo(meta)

    const subprocess = youtubedl.exec(playlistUrl, flags, {
      stdio: ['ignore', 'pipe', 'pipe'],
      reject: false,
      cwd: outputDir
    })

    const items = meta.entries.map((e) => ({ ...e, status: 'pending' }))
    const failures = []
    let currentItem = null
    let aborted = false

    const killSubprocess = (sig = 'SIGINT') => {
      if (subprocess && !subprocess.killed) {
        try { subprocess.kill(sig) } catch {}
      }
    }

    const onAbort = () => {
      aborted = true
      killSubprocess('SIGINT')
    }

    if (signal) {
      if (signal.aborted) onAbort()
      else signal.addEventListener('abort', onAbort)
    }

    const lineBuffer = (chunk, acc) => {
      acc += chunk
      const lines = acc.split(/\n/)
      acc = lines.pop() || ''
      return { lines, acc }
    }

    let stdoutAcc = ''
    let stderrAcc = ''

    subprocess.stdout.on('data', (chunk) => {
      const s = chunk.toString()
      if (onStdout) onStdout(s)

      stdoutAcc += s
      let parsed
      while ((parsed = lineBuffer(stdoutAcc, '')). lines.length) {
        for (const line of parsed.lines) {
          const itemLine = parseItemLine(line)
          if (itemLine) {
            currentItem = itemLine.currentItem
            const entry = items[currentItem - 1]
            if (entry && entry.status === 'pending') {
              entry.status = 'downloading'
              if (onItemStart) onItemStart(entry)
            }
          }

          const dest = parseDestinationLine(line)
          if (dest) {
            const entry = items.find((e) => e.playlistIndex === dest.playlistIndex)
            if (entry) {
              entry.status = 'done'
              if (onItemComplete) onItemComplete(entry)
            }
          }

          const progress = parseProgressLine(line)
          if (progress && currentItem != null) {
            const entry = items[currentItem - 1]
            if (entry) {
              entry.percent = progress.percent
              entry.speed = progress.speed
              entry.eta = progress.eta
              if (onItemProgress) onItemProgress(entry)
            }
          }
        }
        stdoutAcc = parsed.acc
      }
    })

    subprocess.stderr.on('data', (chunk) => {
      const s = chunk.toString()
      if (onStderr) onStderr(s)

      stderrAcc += s
      let parsed
      while ((parsed = lineBuffer(stderrAcc, '')). lines.length) {
        for (const line of parsed.lines) {
          const failure = parseErrorLine(line, indexById)
          if (failure) {
            if (failure.playlistIndex == null && currentItem != null) {
              failure.playlistIndex = currentItem
            }
            failures.push(failure)
            if (onItemFailed) onItemFailed(failure)

            if (failure.playlistIndex != null) {
              const entry = items.find((e) => e.playlistIndex === failure.playlistIndex)
              if (entry) {
                entry.status = 'failed'
                entry.reason = failure.reason
              }
            }
          }
        }
        stderrAcc = parsed.acc
      }
    })

    subprocess.on('error', () => {})

    let result
    try {
      result = await subprocess
    } catch {}

    if (signal) signal.removeEventListener('abort', onAbort)

    const exitCode = result && result.exitCode != null ? result.exitCode : (aborted ? -1 : 1)

    if (stdoutAcc) {
      const itemLine = parseItemLine(stdoutAcc)
      if (itemLine) currentItem = itemLine.currentItem
      const dest = parseDestinationLine(stdoutAcc)
      if (dest) {
        const entry = items.find((e) => e.playlistIndex === dest.playlistIndex)
        if (entry) entry.status = 'done'
      }
      const progress = parseProgressLine(stdoutAcc)
      if (progress && currentItem != null) {
        const entry = items[currentItem - 1]
        if (entry) {
          entry.percent = progress.percent
          entry.speed = progress.speed
          entry.eta = progress.eta
        }
      }
    }
    if (stderrAcc) {
      const failure = parseErrorLine(stderrAcc, indexById)
      if (failure) {
        if (failure.playlistIndex == null && currentItem != null) {
          failure.playlistIndex = currentItem
        }
        failures.push(failure)
        if (failure.playlistIndex != null) {
          const entry = items.find((e) => e.playlistIndex === failure.playlistIndex)
          if (entry) {
            entry.status = 'failed'
            entry.reason = failure.reason
          }
        }
      }
    }

    const seen = new Set()
    const uniqueFailures = failures.filter((f) => {
      const key = f.playlistIndex != null ? `idx:${f.playlistIndex}` : `id:${f.id}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

    const failureIds = new Set(uniqueFailures.map((f) => f.id))
    const failureIndices = new Set(uniqueFailures.filter((f) => f.playlistIndex != null).map((f) => f.playlistIndex))

    const downloaded = items.filter((e) => !failureIds.has(e.id) && !failureIndices.has(e.playlistIndex) && e.status === 'done').length
    const skipped = total - downloaded

    return {
      playlist: meta.title,
      format,
      outputDir: path.resolve(outputDir),
      total,
      downloaded,
      skipped,
      failures: uniqueFailures,
      items,
      exitCode,
      aborted
    }
  })()
}

async function fetchVideoMetadata(videoUrl) {
  const result = await youtubedl(videoUrl, {
    dumpSingleJson: true,
    simulate: true,
    noWarnings: true,
    ignoreErrors: true
  })

  return {
    id: result.id,
    title: result.title || '(Untitled)',
    url: result.webpage_url || videoUrl
  }
}

function downloadSingleVideo(videoUrl, format, outputDir, options = {}) {
  const {
    signal,
    onStdout,
    onStderr,
    onItemStart,
    onItemProgress,
    onItemComplete,
    onItemFailed,
    onVideoInfo
  } = options

  return (async () => {
    const flags = buildFlags(format, outputDir, 'single')

    let meta
    try {
      meta = await fetchVideoMetadata(videoUrl)
    } catch {
      meta = { id: 'unknown', title: '(Unknown Video)', url: videoUrl }
    }

    if (onVideoInfo) onVideoInfo(meta)

    const subprocess = youtubedl.exec(videoUrl, flags, {
      stdio: ['ignore', 'pipe', 'pipe'],
      reject: false,
      cwd: outputDir
    })

    const item = { id: meta.id, title: meta.title, status: 'pending', percent: null, speed: 0, eta: null }
    const failures = []
    let aborted = false

    const killSubprocess = (sig = 'SIGINT') => {
      if (subprocess && !subprocess.killed) {
        try { subprocess.kill(sig) } catch {}
      }
    }

    const onAbort = () => {
      aborted = true
      killSubprocess('SIGINT')
    }

    if (signal) {
      if (signal.aborted) onAbort()
      else signal.addEventListener('abort', onAbort)
    }

    const lineBuffer = (chunk, acc) => {
      acc += chunk
      const lines = acc.split(/\n/)
      acc = lines.pop() || ''
      return { lines, acc }
    }

    let stdoutAcc = ''
    let stderrAcc = ''

    subprocess.stdout.on('data', (chunk) => {
      const s = chunk.toString()
      if (onStdout) onStdout(s)

      stdoutAcc += s
      let parsed
      while ((parsed = lineBuffer(stdoutAcc, '')). lines.length) {
        for (const line of parsed.lines) {
          if (item.status === 'pending') {
            item.status = 'downloading'
            if (onItemStart) onItemStart(item)
          }
          const dest = parseDestinationLine(line)
          if (dest) {
            item.status = 'done'
            item.percent = 100
            if (onItemComplete) onItemComplete(item)
          }
          const progress = parseProgressLine(line)
          if (progress) {
            item.percent = progress.percent
            item.speed = progress.speed
            item.eta = progress.eta
            if (onItemProgress) onItemProgress(item)
          }
        }
        stdoutAcc = parsed.acc
      }
    })

    subprocess.stderr.on('data', (chunk) => {
      const s = chunk.toString()
      if (onStderr) onStderr(s)

      stderrAcc += s
      let parsed
      while ((parsed = lineBuffer(stderrAcc, '')). lines.length) {
        for (const line of parsed.lines) {
          const failure = parseErrorLine(line, new Map([[item.id, { playlistIndex: null, title: item.title }]]))
          if (failure) {
            failure.playlistIndex = null
            failures.push(failure)
            if (onItemFailed) onItemFailed(failure)
            item.status = 'failed'
            item.reason = failure.reason
          }
        }
        stderrAcc = parsed.acc
      }
    })

    subprocess.on('error', () => {})

    let result
    try {
      result = await subprocess
    } catch {}

    if (signal) signal.removeEventListener('abort', onAbort)

    const exitCode = result && result.exitCode != null ? result.exitCode : (aborted ? -1 : 1)

    if (stdoutAcc) {
      const dest = parseDestinationLine(stdoutAcc)
      if (dest) {
        item.status = 'done'
        item.percent = 100
      }
      const progress = parseProgressLine(stdoutAcc)
      if (progress) {
        item.percent = progress.percent
        item.speed = progress.speed
        item.eta = progress.eta
      }
    }
    if (stderrAcc) {
      const failure = parseErrorLine(stderrAcc, new Map([[item.id, { playlistIndex: null, title: item.title }]]))
      if (failure) {
        failures.push(failure)
        if (onItemFailed) onItemFailed(failure)
        item.status = 'failed'
        item.reason = failure.reason
      }
    }

    return {
      type: 'single',
      video: meta,
      format,
      outputDir: path.resolve(outputDir),
      total: 1,
      downloaded: item.status === 'done' ? 1 : 0,
      skipped: 0,
      failures,
      items: [item],
      exitCode,
      aborted
    }
  })()
}

async function downloadFromSpotify(spotifyUrl, format, outputDir, options = {}) {
  let query = null

  try {
    const meta = await youtubedl(spotifyUrl, {
      dumpSingleJson: true,
      simulate: true,
      noWarnings: true,
      ignoreErrors: true
    })
    const parts = [meta.artist, meta.artist2, meta.album, meta.title].filter(Boolean)
    query = parts.join(' - ') || meta.title || meta.webpage_url
  } catch {
    const parts = spotifyUrl.replace(/\/$/, '').split('/')
    const last = parts[parts.length - 1] || spotifyUrl
    const decoded = decodeURIComponent(last)
    if (decoded.length > 3 && !/^[A-Za-z0-9_-]{20,}$/.test(decoded)) {
      query = decoded
    }
  }

  if (!query) {
    throw new DownloadError(
      'Could not extract meaningful metadata from the Spotify URL. ' +
      'Spotify URLs without accessible metadata cannot be auto-searched on YouTube. ' +
      'Try pasting a direct YouTube URL or a YouTube search URL instead.',
      'spotify'
    )
  }

  const searchUrl = `ytsearch1:${query}`
  const result = await downloadSingleVideo(searchUrl, format, outputDir, options)
  return { ...result, type: 'spotify' }
}

module.exports = {
  checkDependencies,
  fetchPlaylistMetadata,
  fetchVideoMetadata,
  downloadPlaylist,
  downloadSingleVideo,
  downloadFromSpotify,
  buildFlags,
  OUTPUT_TEMPLATE,
  SINGLE_TEMPLATE,
  FORMAT_FLAGS
}
