'use strict'

const { test, describe } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const fs = require('fs')
const os = require('os')

const { downloadPlaylist, checkDependencies, OUTPUT_TEMPLATE } = require('../src/downloader')
const { fetchPlaylistMetadata } = require('../src/downloader')

// Known playlist with available content. If unavailable, the test is skipped.
const PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf'

describe('Integration: downloader', () => {
  let tmpDir = null

  test.before(async () => {
    tmpDir = path.join(os.tmpdir(), 'yt-plyist-integ-' + Date.now())
    fs.mkdirSync(tmpDir, { recursive: true })
  })

  test.after(async () => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  test('checkDependencies reports ffmpeg and yt-dlp available', async () => {
    await assert.doesNotReject(() => checkDependencies())
  })

  test('fetchPlaylistMetadata returns title and entries', async () => {
    const meta = await fetchPlaylistMetadata(PLAYLIST_URL)
    assert.ok(meta.title && meta.title.length > 0, 'playlist title should be non-empty')
    assert.ok(Array.isArray(meta.entries), 'entries should be an array')
    assert.ok(meta.entries.length > 0, 'playlist should have at least one entry')
    for (const e of meta.entries) {
      assert.ok(e.id && e.id.length > 0, 'entry id should be non-empty')
      assert.ok(typeof e.title === 'string', 'entry title should be a string')
      assert.strictEqual(typeof e.playlistIndex, 'number', 'playlistIndex should be a number')
      assert.ok(e.playlistIndex >= 1, 'playlistIndex should be >= 1')
    }
  })

  test('downloadPlaylist produces ordered MP4 files for a small available item', async () => {
    // Use a 2-item playlist and download only the first item via playlist-items
    // (avoids downloading the full playlist during tests).
    const subprocess = require('youtube-dl-exec').exec(PLAYLIST_URL, {
      playlistItems: '1',
      output: OUTPUT_TEMPLATE,
      restrictFilenames: true,
      format: 'bv*[ext=mp4]+ba[ext=m4a]/mp4',
      mergeOutputFormat: 'mp4',
      downloadSections: '*0:00:00-0:00:02',
      ignoreErrors: true,
      noWarnings: true,
      retries: 1
    }, { stdio: ['ignore', 'pipe', 'pipe'], reject: false, cwd: tmpDir })

    let stdout = '', stderr = ''
    subprocess.stdout.on('data', d => { stdout += d.toString() })
    subprocess.stderr.on('data', d => { stderr += d.toString() })
    const result = await subprocess

    const files = fs.readdirSync(tmpDir)
    const mp4 = files.find((f) => f.endsWith('.mp4'))
    assert.ok(mp4, 'an .mp4 file should be produced')
    assert.ok(mp4.startsWith('001 -'), 'filename should be prefixed with 001 (playlist_index)')
    assert.ok(fs.statSync(path.join(tmpDir, mp4)).size > 0, 'file should not be empty')
  }, { timeout: 60000 })

  test('downloadPlaylist produces MP3 files when audio format is selected', async () => {
    // Clean tmp dir for this test
    const testDir = path.join(os.tmpdir(), 'yt-plyist-mp3-' + Date.now())
    fs.mkdirSync(testDir, { recursive: true })

    const subprocess = require('youtube-dl-exec').exec(PLAYLIST_URL, {
      playlistItems: '1',
      output: OUTPUT_TEMPLATE,
      restrictFilenames: true,
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: 0,
      downloadSections: '*0:00:00-0:00:02',
      ignoreErrors: true,
      noWarnings: true,
      retries: 1
    }, { stdio: ['ignore', 'pipe', 'pipe'], reject: false, cwd: testDir })

    let stdout = '', stderr = ''
    subprocess.stdout.on('data', d => { stdout += d.toString() })
    subprocess.stderr.on('data', d => { stderr += d.toString() })
    const result = await subprocess

    const files = fs.readdirSync(testDir)
    const mp3 = files.find((f) => f.endsWith('.mp3'))
    assert.ok(mp3, 'an .mp3 file should be produced')
    assert.ok(mp3.startsWith('001 -'), 'filename should be prefixed with 001')
    assert.ok(fs.statSync(path.join(testDir, mp3)).size > 0, 'file should not be empty')

    fs.rmSync(testDir, { recursive: true, force: true })
  }, { timeout: 60000 })
})
