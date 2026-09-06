'use strict'

const { URL } = require('url')
const { ValidationError } = require('./errors')

const YOUTUBE_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'youtu.be',
  'music.youtube.com'
])

const PLAYLIST_ID_RE = /^[A-Za-z][A-Za-z0-9_-]{5,}$/

const FORMATS = [
  { id: 'best-mp4', label: 'Best MP4 (H.264 + AAC)', aliases: ['1', 'best', 'mp4', 'best-mp4'], flags: { format: 'bv*[ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' } },
  { id: '1080p', label: '1080p MP4', aliases: ['2', '1080', '1080p'], flags: { format: 'bv[height<=1080][ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' } },
  { id: '720p', label: '720p MP4', aliases: ['3', '720', '720p'], flags: { format: 'bv[height<=720][ext=mp4]+ba[ext=m4a]/mp4', mergeOutputFormat: 'mp4' } },
  { id: 'mp3', label: 'MP3 Audio', aliases: ['4', 'mp3', 'audio'], flags: { extractAudio: true, audioFormat: 'mp3', audioQuality: 0 } },
  { id: 'webm', label: 'WebM (VP9/AV1 + Opus)', aliases: ['5', 'webm'], flags: { format: 'bv*[ext=webm]+ba[ext=webm]/webm', mergeOutputFormat: 'webm' } },
  { id: 'm4a', label: 'M4A Audio (AAC)', aliases: ['6', 'm4a', 'aac'], flags: { extractAudio: true, audioFormat: 'm4a' } },
  { id: 'original', label: 'Original (Best Available)', aliases: ['0', 'orig', 'original', 'best'], flags: { format: 'bv+ba/b' } }
]

function detectUrlType(input) {
  const trimmed = (input || '').trim()
  if (!trimmed) return { type: 'empty', url: null }

  let parsed
  try { parsed = new URL(trimmed) } catch { return { type: 'invalid', url: null } }

  const host = parsed.hostname

  if (host.includes('spotify.com')) {
    return { type: 'spotify', url: trimmed }
  }

  if (YOUTUBE_HOSTS.has(host) || YOUTUBE_HOSTS.has(host.replace(/^www\./, ''))) {
    if (parsed.pathname === '/playlist' || parsed.searchParams.has('list')) {
      const listId = parsed.searchParams.get('list')
      if (!listId || !PLAYLIST_ID_RE.test(listId.trim())) {
        return { type: 'invalid', url: null }
      }
      const playlistUrl = new URL('https://www.youtube.com/playlist')
      playlistUrl.searchParams.set('list', listId.trim())
      const extraParams = ['index']
      for (const key of extraParams) {
        const val = parsed.searchParams.get(key)
        if (val) playlistUrl.searchParams.set(key, val)
      }
      return { type: 'playlist', url: playlistUrl.toString() }
    }
    return { type: 'video', url: trimmed }
  }

  return { type: 'unknown', url: null }
}

function parseInput(input) {
  const detected = detectUrlType(input)
  if (detected.type === 'playlist') return detected.url
  if (detected.type === 'empty') throw new ValidationError('URL must not be empty.', 'url')
  if (detected.type === 'invalid') throw new ValidationError('Invalid URL format or missing playlist list= parameter.', 'url')
  if (detected.type === 'unknown') throw new ValidationError('URL must be a YouTube domain (youtube.com, youtu.be) or Spotify.', 'url')
  throw new ValidationError('A YouTube playlist URL is required for this mode.', 'url')
}

function validateFormat(selection) {
  const normalized = String(selection || '').trim().toLowerCase()
  for (const fmt of FORMATS) {
    if (fmt.aliases.map((a) => a.toLowerCase()).includes(normalized)) return fmt.id
  }
  throw new ValidationError(
    `Format must be "0"-"6" or one of: ${FORMATS.map((f) => f.aliases.filter((a) => !/^\d+$/.test(a)).join(', ')).join(', ')}.`,
    'format'
  )
}

module.exports = {
  detectUrlType,
  parseInput,
  validateFormat,
  FORMATS
}
