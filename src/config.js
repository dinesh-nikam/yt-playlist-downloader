'use strict'

const os = require('os')
const path = require('path')
const fs = require('fs')

const CONFIG_DIR = process.platform === 'win32'
  ? path.join(process.env.APPDATA || os.homedir(), 'yt-plyist-downloader')
  : path.join(os.homedir(), '.config', 'yt-plyist-downloader')

const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json')

const DEFAULTS = {
  activeProfile: 'default',
  profiles: {
    default: {
      format: 'best-mp4',
      outputDir: path.join(os.homedir(), 'Downloads', 'YouTube'),
      retries: 10,
      socketTimeout: 30
    },
    music: {
      format: 'mp3',
      audioQuality: 0,
      outputDir: path.join(os.homedir(), 'Music', 'YouTube'),
      retries: 10
    },
    archive: {
      format: 'best-mp4',
      outputDir: path.join(os.homedir(), 'Archive', 'YouTube'),
      retries: 20,
      socketTimeout: 60
    }
  }
}

function ensureConfigDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true })
  }
}

function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return { ...DEFAULTS, ...parsed, profiles: { ...DEFAULTS.profiles, ...(parsed.profiles || {}) } }
  } catch {
    const config = { ...DEFAULTS }
    saveConfig(config)
    return config
  }
}

function saveConfig(config) {
  ensureConfigDir()
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n', 'utf8')
}

function getProfile(config, name) {
  const profileName = name || config.activeProfile || 'default'
  const profile = config.profiles[profileName]
  if (!profile) {
    throw new Error(`Profile "${profileName}" not found. Available: ${Object.keys(config.profiles).join(', ')}`)
  }
  return { name: profileName, ...profile }
}

function listProfiles(config) {
  return Object.entries(config.profiles).map(([name, opts]) => ({ name, ...opts }))
}

module.exports = {
  CONFIG_DIR,
  CONFIG_FILE,
  DEFAULTS,
  loadConfig,
  saveConfig,
  getProfile,
  listProfiles,
  ensureConfigDir
}
