'use strict'

const { test, describe } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const fs = require('fs')

const { detectUrlType, validateFormat, FORMATS } = require('../src/validator')
const { ensureDirectory } = require('../src/filesystem')
const { AppError, ValidationError, DependencyError, FilesystemError } = require('../src/errors')

describe('URL detection', () => {
  test('rejects empty input', () => {
    const out = detectUrlType('')
    assert.strictEqual(out.type, 'empty')
    assert.strictEqual(out.url, null)
  })

  test('rejects non-YouTube/Spotify URL', () => {
    const out = detectUrlType('https://example.com/playlist?list=abc')
    assert.strictEqual(out.type, 'unknown')
    assert.strictEqual(out.url, null)
  })

  test('accepts YouTube playlist URL', () => {
    const out = detectUrlType('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf')
    assert.strictEqual(out.type, 'playlist')
    assert.ok(out.url.includes('list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf'))
  })

  test('accepts YouTube watch URL as video', () => {
    const out = detectUrlType('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    assert.strictEqual(out.type, 'video')
    assert.ok(out.url.includes('dQw4w9WgXcQ'))
  })

  test('accepts Spotify URL', () => {
    const out = detectUrlType('https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh')
    assert.strictEqual(out.type, 'spotify')
    assert.ok(out.url.includes('spotify.com'))
  })

  test('rejects YouTube URL without list param as playlist-only input', () => {
    const out = detectUrlType('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    assert.strictEqual(out.type, 'video')
  })
})

describe('Format validation', () => {
  test('accepts menu numbers', () => {
    assert.strictEqual(validateFormat('1'), 'best-mp4')
    assert.strictEqual(validateFormat('2'), '1080p')
    assert.strictEqual(validateFormat('3'), '720p')
    assert.strictEqual(validateFormat('4'), 'mp3')
    assert.strictEqual(validateFormat('5'), 'webm')
    assert.strictEqual(validateFormat('6'), 'm4a')
  })

  test('accepts format name aliases', () => {
    assert.strictEqual(validateFormat('mp4'), 'best-mp4')
    assert.strictEqual(validateFormat('best'), 'best-mp4')
    assert.strictEqual(validateFormat('best-mp4'), 'best-mp4')
    assert.strictEqual(validateFormat('1080p'), '1080p')
    assert.strictEqual(validateFormat('1080'), '1080p')
    assert.strictEqual(validateFormat('720p'), '720p')
    assert.strictEqual(validateFormat('720'), '720p')
    assert.strictEqual(validateFormat('mp3'), 'mp3')
    assert.strictEqual(validateFormat('audio'), 'mp3')
    assert.strictEqual(validateFormat('webm'), 'webm')
    assert.strictEqual(validateFormat('m4a'), 'm4a')
    assert.strictEqual(validateFormat('aac'), 'm4a')
  })

  test('rejects invalid format', () => {
    assert.throws(() => validateFormat('9'), ValidationError)
    assert.throws(() => validateFormat(''), ValidationError)
    assert.throws(() => validateFormat('avi'), ValidationError)
  })

  test('catalog is internally consistent', () => {
    const ids = new Set()
    for (const f of FORMATS) {
      assert.ok(f.id, 'every format has an id')
      assert.ok(f.label, 'every format has a label')
      assert.ok(f.flags && Object.keys(f.flags).length > 0, `${f.id} has yt-dlp flags`)
      assert.ok(!ids.has(f.id), `format ids are unique (${f.id})`)
      ids.add(f.id)
    }
    const expectedAliases = {
      'best-mp4': ['1', 'best', 'mp4', 'best-mp4'],
      '1080p': ['2', '1080', '1080p'],
      '720p': ['3', '720', '720p'],
      'mp3': ['4', 'mp3', 'audio'],
      'webm': ['5', 'webm'],
      'm4a': ['6', 'm4a', 'aac'],
      'original': ['0', 'orig', 'original', 'best']
    }
    for (const f of FORMATS) {
      const expected = expectedAliases[f.id]
      assert.ok(expected, `expected aliases defined for ${f.id}`)
      for (const alias of expected) {
        assert.ok(
          f.aliases.map((a) => a.toLowerCase()).includes(alias.toLowerCase()),
          `${f.id} should include alias "${alias}"`
        )
      }
    }
  })
})

describe('Filesystem', () => {
  const tmpDir = path.join(require('os').tmpdir(), 'yt-plyist-test-' + Date.now())

  test('creates missing directory', async () => {
    const target = path.join(tmpDir, 'a', 'b', 'c')
    const result = await ensureDirectory(target)
    assert.strictEqual(result, target)
    assert.ok(fs.existsSync(target))
  })

  test('returns existing writable directory', async () => {
    const result = await ensureDirectory(tmpDir)
    assert.ok(fs.existsSync(result))
  })

  test('throws on path with invalid character', async () => {
    const invalid = path.join(tmpDir, 'invalid|name')
    await assert.rejects(() => ensureDirectory(invalid), FilesystemError)
  })
})

describe('Errors', () => {
  test('ValidationError carries code and field', () => {
    const err = new ValidationError('bad input', 'playlistUrl')
    assert.strictEqual(err.code, 'ERR_VALIDATION')
    assert.strictEqual(err.field, 'playlistUrl')
    assert.ok(err instanceof Error)
  })

  test('DependencyError carries dependency name', () => {
    const err = new DependencyError('missing', 'ffmpeg')
    assert.strictEqual(err.dependency, 'ffmpeg')
    assert.strictEqual(err.code, 'ERR_DEPENDENCY')
  })

  test('FilesystemError carries path', () => {
    const err = new FilesystemError('no write', '/tmp/x')
    assert.strictEqual(err.path, '/tmp/x')
  })

  test('AppError is instanceof Error', () => {
    const err = new AppError('base')
    assert.ok(err instanceof Error)
    assert.strictEqual(err.code, 'ERR_APP')
  })
})
