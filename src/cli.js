'use strict'

const path = require('path')
const readline = require('readline')
const { ValidationError, DependencyError, FilesystemError, DownloadError } = require('./errors')
const { checkDependencies, downloadPlaylist, downloadSingleVideo, downloadFromSpotify } = require('./downloader')
const { detectUrlType, validateFormat, parseInput, FORMATS } = require('./validator')
const { ensureDirectory } = require('./filesystem')
const { createDashboard, PlainProgress } = require('./tui')
const { loadConfig, saveConfig, getProfile, listProfiles, CONFIG_FILE } = require('./config')

function parseCliArgs() {
  const args = process.argv.slice(2)
  const opts = {
    profile: null,
    config: null,
    plain: false,
    listProfiles: false,
    url: null,
    format: null,
    output: null
  }

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--profile':
      case '-p':
        opts.profile = args[++i] || null
        break
      case '--config':
      case '-c':
        opts.config = args[++i] || null
        break
      case '--plain':
        opts.plain = true
        break
      case '--list-profiles':
      case '--profiles':
        opts.listProfiles = true
        break
      case '--url':
      case '-u':
        opts.url = args[++i] || null
        break
      case '--format':
      case '-f':
        opts.format = args[++i] || null
        break
      case '--output':
      case '-o':
        opts.output = args[++i] || null
        break
      case '--help':
      case '-h':
        printHelp()
        process.exit(0)
        break
      case '--version':
      case '-v':
        console.log('youtube-playlist-downloader v1.2.0')
        process.exit(0)
        break
    }
  }
  return opts
}

function printHelp() {
  console.log(`
YouTube Playlist Downloader v1.2.0

Usage:
  node src/cli.js [options]

Options:
  -u, --url <url>         URL to download (YouTube playlist, YouTube video, or Spotify)
  -f, --format <id>       Format id or alias (best-mp4, 1080p, 720p, mp3, webm, m4a, original)
  -o, --output <dir>      Output directory
  -p, --profile <name>    Use a config profile (default: default)
  -c, --config <path>     Path to config file (default: ~/.config/yt-plyist-downloader/config.json)
      --plain             Disable rich terminal UI (plain text mode)
      --list-profiles     List available profiles and exit
  -h, --help              Show this help
  -v, --version           Show version

Modes (auto-detected from URL):
  Playlist  YouTube playlist URL with list= parameter
  Video     YouTube watch URL or any YouTube video URL
  Spotify   Spotify track/album/playlist URL (searches YouTube)

Examples:
  node src/cli.js
  node src/cli.js -u "https://www.youtube.com/playlist?list=..." -f mp3 -o ./music
  node src/cli.js -u "https://www.youtube.com/watch?v=..." -f 720p --plain
  node src/cli.js -u "https://open.spotify.com/track/..." -f mp3
`)
}

function createPrompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer)
    })
  })
}

async function promptUrl() {
  while (true) {
    const input = await createPrompt('Enter URL (YouTube playlist, YouTube video, or Spotify): ')
    try {
      const detected = detectUrlType(input)
      if (detected.type === 'invalid' || detected.type === 'empty' || detected.type === 'unknown') {
        throw new ValidationError(detected.type === 'empty' ? 'URL must not be empty.' : 'Invalid URL. Enter a YouTube or Spotify URL.', 'url')
      }
      return detected
    } catch (e) {
      if (e instanceof ValidationError) {
        console.log(`\x1b[31mError: ${e.message}\x1b[0m\n`)
      } else {
        throw e
      }
    }
  }
}

async function promptFormat(profileFormat) {
  while (true) {
    console.log('\nSelect download format:')
    FORMATS.forEach((f, i) => {
      const marker = f.id === profileFormat ? ' (profile)' : ''
      console.log(`  ${i + 1}. ${f.label}${marker}`)
    })
    const input = await createPrompt('Choice [0-6]: ')
    try {
      return validateFormat(input)
    } catch (e) {
      if (e instanceof ValidationError) {
        console.log(`\x1b[31mError: ${e.message}\x1b[0m\n`)
      } else {
        throw e
      }
    }
  }
}

async function promptOutputDir(profileDir) {
  const defaultDir = profileDir || path.resolve('downloads')
  while (true) {
    const raw = await createPrompt(`Output directory [${defaultDir}]: `)
    const dir = raw.trim() || defaultDir
    try {
      const resolved = await ensureDirectory(dir)
      return resolved
    } catch (e) {
      if (e instanceof FilesystemError) {
        console.log(`\x1b[31mError: ${e.message}\x1b[0m\n`)
      } else {
        throw e
      }
    }
  }
}

function formatSummaryLabel(format) {
  const map = { 'best-mp4': 'Best MP4', '1080p': '1080p MP4', '720p': '720p MP4', 'mp3': 'MP3', 'webm': 'WebM', 'm4a': 'M4A', 'original': 'Original' }
  return map[format] || format.toUpperCase()
}

async function run() {
  const cliOpts = parseCliArgs()

  if (cliOpts.listProfiles) {
    const config = loadConfig()
    const profiles = listProfiles(config)
    console.log('Available profiles:\n')
    for (const p of profiles) {
      console.log(`  ${colorProfileName(p.name, p.name === config.activeProfile)}`)
      console.log(`    Format:   ${formatSummaryLabel(p.id || p.format)}`)
      console.log(`    Output:   ${p.outputDir}`)
      if (p.audioQuality !== undefined) console.log(`    Quality:  ${p.audioQuality}`)
      console.log('')
    }
    process.exit(0)
  }

  const config = loadConfig()
  let profile
  try {
    profile = getProfile(config, cliOpts.profile)
  } catch (e) {
    console.log(`\x1b[31m${e.message}\x1b[0m`)
    process.exit(1)
  }

  const dashboard = createDashboard({ plain: cliOpts.plain })

  let downloadController = null
  const sigintHandler = () => {
    if (downloadController) {
      downloadController.abort()
    }
  }
  process.on('SIGINT', sigintHandler)

  try {
    await checkDependencies()

    let detected
    if (cliOpts.url) {
      detected = detectUrlType(cliOpts.url)
      if (detected.type === 'invalid' || detected.type === 'empty' || detected.type === 'unknown') {
        throw new ValidationError(detected.type === 'empty' ? 'URL must not be empty.' : 'Invalid URL. Enter a YouTube or Spotify URL.', 'url')
      }
    } else {
      detected = await promptUrl()
    }

    let format
    if (cliOpts.format) {
      try {
        format = validateFormat(cliOpts.format)
      } catch (e) {
        if (e instanceof ValidationError) throw e
        throw new ValidationError(`Invalid format: ${cliOpts.format}`, 'format')
      }
    } else {
      format = await promptFormat(profile.format)
    }

    let outputDir
    if (cliOpts.output) {
      try {
        outputDir = await ensureDirectory(cliOpts.output)
      } catch (e) {
        if (e instanceof FilesystemError) throw e
        throw new FilesystemError(`Cannot use output directory: ${cliOpts.output}`, cliOpts.output)
      }
    } else {
      outputDir = await promptOutputDir(profile.outputDir)
    }

    dashboard.init()
    downloadController = new AbortController()

    const callbacks = {
      signal: downloadController.signal,
      onPlaylistInfo: (meta) => {
        dashboard.update({
          playlistName: meta.title,
          total: meta.entries.length,
          items: meta.entries.map((e) => ({ ...e, status: 'pending', speed: 0, eta: null, percent: null }))
        })
      },
      onVideoInfo: (meta) => {
        dashboard.update({
          playlistName: meta.title,
          total: 1,
          items: [{ ...meta, status: 'pending', speed: 0, eta: null, percent: null }]
        })
      },
      onItemStart: (item) => {
        dashboard.updateCurrentItem({ ...item, status: 'downloading', percent: 0, speed: 0, eta: null })
      },
      onItemProgress: (item) => {
        dashboard.updateCurrentItem(item)
      },
      onItemComplete: (item) => {
        dashboard.pushItem({ ...item, status: 'done', percent: 100, speed: item.speed || 0, eta: 0 })
      },
      onItemFailed: (item) => {
        dashboard.pushItem({ ...item, status: 'failed', reason: item.reason })
      },
      onStdout: () => {},
      onStderr: () => {}
    }

    let summary
    if (detected.type === 'playlist') {
      summary = await downloadPlaylist(detected.url, format, outputDir, callbacks)
    } else if (detected.type === 'video') {
      summary = await downloadSingleVideo(detected.url, format, outputDir, callbacks)
    } else if (detected.type === 'spotify') {
      if (!cliOpts.url) {
        console.log(`\x1b[36mSpotify URL detected. Searching YouTube for: ${detected.url}\x1b[0m\n`)
      }
      summary = await downloadFromSpotify(detected.url, format, outputDir, callbacks)
    }

    dashboard.setSummary({
      downloaded: summary.downloaded,
      failed: summary.failures.length,
      skipped: summary.skipped,
      total: summary.total
    })

    dashboard.destroy()
    downloadController = null

    if (summary.aborted) {
      console.log('\nDownload interrupted by user.')
      console.log('Cleaning up...')
      process.exit(130)
    }

    printSummary(summary)
    process.exit(summary.exitCode === 0 ? 0 : 1)
  } catch (e) {
    dashboard.destroy()
    downloadController = null
    process.off('SIGINT', sigintHandler)

    if (e instanceof DependencyError) {
      console.log(`\x1b[31mDependency error: ${e.message}\x1b[0m`)
      console.log(`\x1b[31mMissing: ${e.dependency}\x1b[0m`)
      console.log('\nPlease install the missing dependency and retry.')
      process.exit(1)
    }
    if (e instanceof DownloadError) {
      console.log(`\x1b[31mDownload error: ${e.message}\x1b[0m`)
      process.exit(1)
    }
    if (e instanceof FilesystemError) {
      console.log(`\x1b[31mFilesystem error: ${e.message}\x1b[0m`)
      process.exit(1)
    }
    if (e instanceof ValidationError) {
      console.log(`\x1b[31mInput error: ${e.message}\x1b[0m`)
      process.exit(1)
    }

    console.log(`\x1b[31mUnexpected error: ${e.message || e}\x1b[0m`)
    if (e.stack) console.log(e.stack)
    process.exit(1)
  }
}

function colorProfileName(name, isActive) {
  if (isActive) return `\x1b[32m${name}\x1b[0m (active)`
  return `\x1b[36m${name}\x1b[0m`
}

function printSummary(result) {
  const fmtLabel = formatSummaryLabel(result.format)
  const sourceLabel = result.type === 'single' ? 'Video' : result.type === 'spotify' ? 'Spotify' : 'Playlist'
  const sourceName = result.video ? result.video.title : result.playlist

  console.log('\n========================================')
  console.log('DOWNLOAD COMPLETE')
  console.log('========================================')
  console.log(`\n${sourceLabel}: ${sourceName}`)
  console.log(`Format:   ${fmtLabel}`)
  console.log(`Output:   ${result.outputDir}`)
  console.log(`\nTotal:    ${result.total}`)
  console.log(`Downloaded: ${result.downloaded}`)
  console.log(`Skipped:   ${result.skipped}`)
  console.log('========================================')

  if (result.failures.length > 0) {
    console.log('\nFailed items:\n')
    for (const f of result.failures) {
      const idx = f.playlistIndex != null ? String(f.playlistIndex).padStart(3, '0') : '???'
      console.log(`[${idx}] ${f.title}`)
      console.log(`     Reason: ${f.reason}\n`)
    }
  }
}

run()
