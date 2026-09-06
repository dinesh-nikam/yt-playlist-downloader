'use strict'

const readline = require('readline')

// ANSI helpers
const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  hideCursor: '\x1b[?25l',
  showCursor: '\x1b[?25h',
  clearScreen: '\x1b[2J',
  cursorHome: '\x1b[H',
  clearLine: '\x1b[2K',
  cursorUp: (n = 1) => `\x1b[${n}A`,
  cursorDown: (n = 1) => `\x1b[${n}B`,
  cursorForward: (n = 1) => `\x1b[${n}C`,
  cursorBack: (n = 1) => `\x1b[${n}D`,
  saveCursor: '\x1b[s',
  restoreCursor: '\x1b[u',
  fg: (color) => `\x1b[38;5;${color}m`,
  bg: (color) => `\x1b[48;5;${color}m`,
}

const COLORS = {
  green: 46,
  yellow: 226,
  red: 196,
  cyan: 51,
  blue: 33,
  gray: 244,
  white: 255,
  darkGray: 236,
}

const BOX = {
  tl: '┌', tr: '┐', bl: '└', br: '┘',
  h: '─', v: '│', ml: '├', mr: '┤', mt: '┬', mb: '┴', cross: '┼'
}

const STATUS_ICON = {
  pending: '○',
  downloading: '↻',
  done: '✓',
  failed: '✗',
  skipped: '⊘'
}

const STATUS_COLOR = {
  pending: COLORS.gray,
  downloading: COLORS.cyan,
  done: COLORS.green,
  failed: COLORS.red,
  skipped: COLORS.yellow
}

function color(text, ansiCode) {
  return `${ANSI.fg(ansiCode)}${text}${ANSI.reset}`
}

function progressBar(percent, width = 30) {
  const filled = Math.round((percent / 100) * width)
  const empty = width - filled
  const bar = `${'█'.repeat(filled)}${'░'.repeat(empty)}`
  const barColor = percent >= 100 ? COLORS.green : percent > 0 ? COLORS.cyan : COLORS.gray
  return `${color(bar, barColor)} ${color(Math.round(percent) + '%', barColor)}`
}

function formatSpeed(bytesPerSec) {
  if (bytesPerSec == null || bytesPerSec <= 0) return `${color('—', COLORS.gray)}`
  const units = ['B/s', 'KiB/s', 'MiB/s', 'GiB/s']
  let i = 0
  let size = bytesPerSec
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++ }
  return `${color(size.toFixed(i === 0 ? 0 : 1) + ' ' + units[i], COLORS.green)}`
}

function formatEta(seconds) {
  if (seconds == null || !isFinite(seconds) || seconds < 0) return `${color('—', COLORS.gray)}`
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${color(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, COLORS.yellow)}`
}

function truncate(str, maxLen) {
  if (!str) return ''
  return str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str
}

function drawLine(text, width, opts = {}) {
  const { leftPad = 0, color: c = COLORS.white, bold = false } = opts
  const pad = ' '.repeat(leftPad)
  const styled = bold ? `${ANSI.bold}${color(text, c)}${ANSI.reset}` : color(text, c)
  return `${pad}${styled}${' '.repeat(Math.max(0, width - leftPad - text.length))}`
}

function drawBox(title, lines, width, opts = {}) {
  const { titleColor = COLORS.cyan, padding = 1 } = opts
  const innerWidth = width - 2
  const topLine = `${BOX.tl}${BOX.h.repeat(innerWidth)}${BOX.tr}`
  const titleLine = `${BOX.v} ${color(title, titleColor)}${' '.repeat(innerWidth - 1 - title.length)}${BOX.v}`
  const emptyLine = `${BOX.v}${' '.repeat(innerWidth)}${BOX.v}`
  const bottomLine = `${BOX.bl}${BOX.h.repeat(innerWidth)}${BOX.br}`

  const contentLines = []
  contentLines.push(topLine)
  contentLines.push(titleLine)
  for (let i = 0; i < padding; i++) contentLines.push(emptyLine)

  for (const line of lines) {
    const text = typeof line === 'string' ? line : line.text
    const lineColor = typeof line === 'object' ? line.color : COLORS.white
    const lineBold = typeof line === 'object' ? line.bold : false
    contentLines.push(drawLine(text, innerWidth, { leftPad: 1, color: lineColor, bold: lineBold }))
  }

  for (let i = 0; i < padding; i++) contentLines.push(emptyLine)
  contentLines.push(bottomLine)
  return contentLines
}

function renderDashboard(state) {
  const termWidth = Math.min(state.termWidth || 80, 120)
  const innerWidth = termWidth - 2
  const lines = []

  // Header
  lines.push(ANSI.cursorHome + ANSI.clearScreen)
  lines.push(color('╔' + '═'.repeat(innerWidth) + '╗', COLORS.blue))
  lines.push(color('║', COLORS.blue) + color(' 🎬 YouTube Playlist Downloader', COLORS.white) + ' '.repeat(innerWidth - 27) + color('║', COLORS.blue))
  lines.push(color('╚' + '═'.repeat(innerWidth) + '╝', COLORS.blue))
  lines.push('')

  // Playlist info
  const playlistInfo = `${ANSI.bold}${color('Playlist:', COLORS.cyan)} ${color(state.playlistName || '—', COLORS.white)} ${color(`(${state.total || 0} items)`, COLORS.gray)}${ANSI.reset}`
  lines.push(playlistInfo)
  lines.push('')

  // Current item box
  if (state.currentItem) {
    const item = state.currentItem
    const idx = String(item.playlistIndex || '?').padStart(3, '0')
    const title = truncate(item.title || '(Untitled)', innerWidth - 10)
    const itemHeader = `${color('[' + idx + ']', COLORS.cyan)} ${color(title, COLORS.white)}`

    const progressLines = []
    if (item.percent != null) {
      progressLines.push({ text: progressBar(item.percent, Math.min(innerWidth - 10, 50)), color: COLORS.white })
    }
    const speedEta = `Speed: ${formatSpeed(item.speed)}  ETA: ${formatEta(item.eta)}`
    progressLines.push({ text: speedEta, color: COLORS.gray })
    const boxLines = drawBox('Now Downloading', [itemHeader, ...progressLines], termWidth, { titleColor: COLORS.green })
    lines.push(...boxLines)
    lines.push('')
  } else if (state.items && state.items.length > 0) {
    const boxLines = drawBox('Now Downloading', [{ text: `${color('Preparing...', COLORS.yellow)}`, color: COLORS.yellow }], termWidth, { titleColor: COLORS.green })
    lines.push(...boxLines)
    lines.push('')
  }

  // Recent items / queue
  if (state.items && state.items.length > 0) {
    const recentItems = state.items.slice(-15)
    const header = `${color('#', COLORS.gray)}  ${color('Title', COLORS.white).padEnd(innerWidth - 35)}  ${color('Status', COLORS.white).padEnd(10)}  ${color('Speed', COLORS.white)}`
    const queueLines = [header]

    for (const item of recentItems) {
      const idx = String(item.playlistIndex || '?').padStart(3, '0')
      const statusIcon = STATUS_ICON[item.status] || '○'
      const statusColor = STATUS_COLOR[item.status] || COLORS.gray
      const title = truncate(item.title || '(Untitled)', innerWidth - 35)
      const statusText = item.status === 'failed' ? color(statusIcon + ' Failed', statusColor) : color(statusIcon + ' ' + (item.status || 'pending'), statusColor)
      const speedText = item.status === 'done' ? formatSpeed(item.speed || 0) : item.status === 'downloading' ? formatSpeed(item.speed || 0) : color('—', COLORS.gray)

      const row = `${color(idx, COLORS.gray)}  ${title.padEnd(innerWidth - 35)}  ${statusText}  ${speedText}`
      queueLines.push(row)
    }

    if (state.items.length > 15) {
      queueLines.push(color(`... and ${state.items.length - 15} more items`, COLORS.gray))
    }

    const boxLines = drawBox('Queue', queueLines, termWidth, { titleColor: COLORS.blue, padding: 0 })
    lines.push(...boxLines)
    lines.push('')
  }

  // Summary
  if (state.summary) {
    const s = state.summary
    const summaryText = `${color('Downloaded:', COLORS.green)} ${s.downloaded}  ${color('Failed:', COLORS.red)} ${s.failed}  ${color('Skipped:', COLORS.yellow)} ${s.skipped}  ${color('Total:', COLORS.cyan)} ${s.total}`
    lines.push(summaryText)
  }

  lines.push(color('Press Ctrl+C to abort.', COLORS.darkGray))

  return lines.join('\n')
}

class Dashboard {
  constructor(options = {}) {
    this.enabled = options.enabled !== false && process.stdout.isTTY
    this.termWidth = options.termWidth || (process.stdout.columns || 80)
    this.state = {
      playlistName: '',
      total: 0,
      currentItem: null,
      items: [],
      summary: null
    }
    this._resizeHandler = () => {
      this.termWidth = Math.min(process.stdout.columns || 80, 120)
    }
  }

  init() {
    if (!this.enabled) return
    process.stdout.on('resize', this._resizeHandler)
    process.stdout.write(ANSI.hideCursor + ANSI.clearScreen + ANSI.cursorHome)
  }

  update(state) {
    if (!this.enabled) return
    Object.assign(this.state, state)
    const output = renderDashboard(this.state)
    process.stdout.write(ANSI.cursorHome + output)
  }

  updateCurrentItem(item) {
    this.state.currentItem = item
    this.update({})
  }

  updateQueueItem(index, item) {
    if (this.state.items[index]) {
      this.state.items[index] = item
    }
    this.update({})
  }

  pushItem(item) {
    this.state.items.push(item)
    this.update({})
  }

  setSummary(summary) {
    this.state.summary = summary
    this.update({})
  }

  destroy() {
    if (!this.enabled) return
    process.stdout.off('resize', this._resizeHandler)
    process.stdout.write(ANSI.showCursor + ANSI.clearScreen + ANSI.cursorHome)
  }
}

// Readline-based plain progress for non-TTY environments
class PlainProgress {
  constructor() {
    this.lastLineLength = 0
  }

  init() {}

  update() {}
  updateCurrentItem(item) {
    if (!item) return
    const idx = String(item.playlistIndex || '?').padStart(3, '0')
    const title = truncate(item.title || '(Untitled)', 50)
    const pct = item.percent != null ? `${Math.round(item.percent)}%` : '--%'
    const speed = formatSpeed(item.speed)
    const eta = formatEta(item.eta)
    const line = `[${idx}] ${title}  ${pct}  ${speed}  ${eta}`
    process.stdout.write('\r' + ' '.repeat(this.lastLineLength) + '\r' + line)
    this.lastLineLength = line.length
  }

  updateQueueItem() {}
  pushItem() {}
  setSummary() {}
  destroy() {
    process.stdout.write('\n')
  }
}

function createDashboard(options = {}) {
  if (options.plain || !process.stdout.isTTY) {
    return new PlainProgress()
  }
  return new Dashboard(options)
}

module.exports = {
  Dashboard,
  PlainProgress,
  createDashboard,
  ANSI,
  COLORS,
  BOX,
  STATUS_ICON,
  STATUS_COLOR,
  progressBar,
  formatSpeed,
  formatEta,
  truncate,
  color,
  drawBox,
  renderDashboard
}
