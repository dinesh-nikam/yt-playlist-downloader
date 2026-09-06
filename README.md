# YouTube Playlist Downloader

[![Version](https://img.shields.io/badge/version-1.2.0-blue.svg)](https://github.com/yourusername/yt-plyist-downloader)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Dependencies](https://img.shields.io/badge/dependencies-1%20prod%20%7C%200%20dev-lightgrey.svg)](package.json)

A terminal-based Node.js CLI that downloads **YouTube playlists, single videos, or Spotify tracks** as MP4 (video) or MP3 (audio), preserving playlist order and streaming live progress.

---

## Table of Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [FFmpeg Installation](#ffmpeg-installation)
- [Quick Start](#quick-start)
- [CLI Options](#cli-options)
- [Modes & URL Detection](#modes--url-detection)
- [Non-Interactive Mode](#non-interactive-mode)
- [Config & Profiles](#config--profiles)
- [Download Formats](#download-formats)
- [Rich Terminal Dashboard](#rich-terminal-dashboard)
- [Usage Examples](#usage-examples)
- [Troubleshooting](#troubleshooting)
- [Architecture](#architecture)
- [Contributing](#contributing)
- [License](#license)
- [Legal / Responsible Use](#legal--responsible-use)

---

## Features

| Feature | Description |
|---------|-------------|
| **Multi-source** | YouTube playlists, single videos, Spotify tracks/albums/playlists |
| **Auto-detection** | Automatically identifies URL type (playlist, video, Spotify) |
| **Rich TUI** | Live dashboard with progress bars, speed, ETA, scrollable queue |
| **Plain mode** | `--plain` flag for CI/automation-friendly output |
| **Config profiles** | Save presets for format, output dir, retries, timeouts |
| **Resume-friendly** | Skips unavailable/private/deleted items, continues rest |
| **Completion summary** | Lists every skipped/failed item with reason |
| **Signal handling** | Graceful Ctrl+C abort with cleanup |
| **Zero-config** | Sensible defaults, works out of the box |

---

## Requirements

- **Node.js** ≥ 18 (LTS recommended)
- **FFmpeg** available on `PATH` (for MP4 merging & MP3 conversion)
- **Internet connection**
- `yt-dlp` is fetched automatically by `youtube-dl-exec` during `npm install` (requires Python 3.9+ as `python3`)

---

## Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/yt-plyist-downloader.git
cd yt-plyist-downloader

# Install dependencies (fetches yt-dlp binary)
npm install
```

---

## FFmpeg Installation

FFmpeg must be installed separately and available on `PATH`. `yt-dlp` uses it for MP4 merging and MP3 conversion.

| Platform | Command |
|----------|---------|
| **Windows (winget)** | `winget install Gyan.FFmpeg` |
| **Windows (Chocolatey)** | `choco install ffmpeg` |
| **Windows (Scoop)** | `scoop install ffmpeg` |
| **macOS (Homebrew)** | `brew install ffmpeg` |
| **Linux (Debian/Ubuntu)** | `sudo apt update && sudo apt install ffmpeg` |
| **Linux (Fedora/RHEL)** | `sudo dnf install ffmpeg` |

Verify with:
```bash
ffmpeg -version
```

---

## Quick Start

```bash
# Interactive mode (prompts for URL, format, output)
npm start
# or
node src/cli.js
```

---

## CLI Options

| Flag | Description |
|------|-------------|
| `-u, --url <url>` | URL to download (YouTube playlist, video, or Spotify) |
| `-f, --format <id>` | Format id or alias (`best-mp4`, `1080p`, `720p`, `mp3`, `webm`, `m4a`, `original`) |
| `-o, --output <dir>` | Output directory |
| `-p, --profile <name>` | Use a config profile (default: `default`) |
| `-c, --config <path>` | Path to config file |
| `--plain` | Disable rich terminal UI (plain text mode) |
| `--list-profiles` | List available profiles and exit |
| `-h, --help` | Show help |
| `-v, --version` | Show version |

---

## Modes & URL Detection

The tool **auto-detects** the source from the URL:

| Mode | URL Pattern | Behavior |
|------|-------------|----------|
| **Playlist** | `youtube.com/playlist?list=...` | Downloads all videos in order |
| **Video** | `youtube.com/watch?v=...` or `youtu.be/...` | Downloads single video |
| **Spotify** | `open.spotify.com/track/...`, `album/...`, `playlist/...` | Searches YouTube for each track |

---

## Non-Interactive Mode

All inputs can be provided via flags for scripts and automation:

```bash
# Download playlist as MP3 to specific directory
node src/cli.js -u "https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf" -f mp3 -o ./music

# Download single video as 720p MP4 with plain output
node src/cli.js -u "https://www.youtube.com/watch?v=dQw4w9WgXcQ" -f 720p -o ./videos --plain

# Download from Spotify (auto-searches YouTube)
node src/cli.js -u "https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh" -f mp3 -o ./spotify-downloads

# Use a saved profile
node src/cli.js -u "https://www.youtube.com/playlist?list=..." -p music
```

When `--url` is provided, the tool skips interactive prompts and uses flag values directly. If `--format` or `--output` are omitted, their defaults come from the active profile.

---

## Config & Profiles

On first run, the app creates a config file at:

- **Windows:** `%APPDATA%\yt-plyist-downloader\config.json`
- **macOS / Linux:** `~/.config/yt-plyist-downloader/config.json`

### Built-in Profiles

| Profile | Format | Output Directory | Notes |
|---------|--------|------------------|-------|
| `default` | Best MP4 | `~/Downloads/YouTube` | H.264 + AAC, highest quality in MP4 |
| `music` | MP3 | `~/Music/YouTube` | VBR 0 (highest quality) |
| `archive` | Best MP4 | `~/Archive/YouTube` | 20 retries, 60s timeout |

### Custom Profile Example

Edit the config file to add your own:

```json
{
  "activeProfile": "default",
  "profiles": {
    "default": {
      "format": "best-mp4",
      "outputDir": "~/Downloads/YouTube",
      "retries": 10,
      "socketTimeout": 30
    },
    "music": {
      "format": "mp3",
      "audioQuality": 0,
      "outputDir": "~/Music/YouTube",
      "retries": 10
    },
    "low-res": {
      "format": "720p",
      "outputDir": "~/Videos/720p",
      "retries": 5
    }
  }
}
```

Use a profile:
```bash
node src/cli.js --profile music
# or
node src/cli.js -p music
```

List all profiles:
```bash
node src/cli.js --list-profiles
```

---

## Download Formats

| # | Format ID | Aliases | Container | Codec | Notes |
|---|-----------|---------|-----------|-------|-------|
| 1 | `best-mp4` | `1`, `best`, `mp4` | MP4 | H.264 + AAC | Default; highest quality in MP4 |
| 2 | `1080p` | `2`, `1080` | MP4 | H.264 + AAC | Capped at 1080p |
| 3 | `720p` | `3`, `720` | MP4 | H.264 + AAC | Capped at 720p |
| 4 | `mp3` | `4`, `audio` | MP3 | MP3 VBR | Extracted from best audio (quality 0) |
| 5 | `webm` | `5` | WebM | VP9/AV1 + Opus | Open-source alternative |
| 6 | `m4a` | `6`, `aac` | M4A | AAC | High-quality audio extraction |
| 0 | `original` | `0`, `orig`, `best` | Various | Best available | No re-encoding, best source quality |

---

## Rich Terminal Dashboard

By default, the app shows a live-updating dashboard:

```
╔══════════════════════════════════════════════════════════════╗
║ 🎬 YouTube Playlist Downloader                              ║
║ Playlist: My Playlist (25 items)                            ║
╠══════════════════════════════════════════════════════════════╣
║ ┌─ Now Downloading ───────────────────────────────────────┐ ║
║ │ [007] My Video Title                                     │ ║
║ │ [████████████████████░░░░░░] 72%  1.2MiB/s  ETA 00:05   │ ║
║ └──────────────────────────────────────────────────────────┘ ║
║                                                              ║
║ ┌─ Queue ─────────────────────────────────────────────────┐ ║
║ │  #   Title                      Status     Speed         │ ║
║ │  001 First Video               ✓ Done     2.1MiB/s      │ ║
║ │  002 Second Video              ✓ Done     1.8MiB/s      │ ║
║ │  003 Third Video               ↻ 72%     1.2MiB/s      │ ║
║ │  004 Fourth Video              ✗ Failed    -            │ ║
║ │  005 Fifth Video               ○ Pending   -            │ ║
║ └──────────────────────────────────────────────────────────┘ ║
║                                                              ║
║ Downloaded: 3  |  Failed: 1  |  Skipped: 0  |  Total: 25   ║
╚═══════════════════════════════════════════════════════════════╝
```

Use `--plain` for simpler text-mode output:
```bash
node src/cli.js --plain
```

---

## Usage Examples

### Interactive Mode

1. Run `node src/cli.js`
2. Paste a YouTube playlist URL, single video URL, or Spotify URL
3. Choose a format (0–6):
   - `0` Original (best available)
   - `1` Best MP4
   - `2` 1080p MP4
   - `3` 720p MP4
   - `4` MP3 Audio
   - `5` WebM
   - `6` M4A Audio
4. Enter the output directory (or press Enter for default)
5. Watch live download progress
6. Review the completion summary

### Non-Interactive / Script Mode

```bash
# Basic usage with all flags
node src/cli.js -u "<url>" -f <format> -o <directory>

# Batch download multiple playlists
for url in "url1" "url2" "url3"; do
  node src/cli.js -u "$url" -f mp3 -o ./music --plain
done
```

The tool skips unavailable, private, deleted, geo-restricted, or age-restricted items and continues through the rest.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| **FFmpeg not found** | Ensure `ffmpeg` is on `PATH`. Run `ffmpeg -version` to confirm. |
| **Unavailable / private videos** | Skipped automatically. Final summary lists each skipped item with reason. |
| **Network failures** | Downloader retries each video up to 10 times (configurable). Persistent failures listed in summary. |
| **Invalid playlist URL** | Tool rejects URLs without `list=` parameter. Provide a valid playlist URL. |
| **Permission errors** | Output directory must be writable. Choose a different path if creation fails. |
| **yt-dlp extraction failures** | Reports `DependencyError`. Reinstall with `npm install` or check Python availability. |
| **Ctrl+C interrupted** | Graceful abort with cleanup. Partial downloads cleaned up automatically. |

---

## Architecture

```
src/
├── cli.js        # Entry point, argument parsing, interactive prompts, orchestration
├── config.js     # Config file management, profiles, defaults
├── downloader.js # yt-dlp orchestration, playlist/video/Spotify downloads
├── errors.js     # Custom error classes (ValidationError, DependencyError, etc.)
├── filesystem.js # Directory creation, path resolution
├── tui.js        # Rich terminal dashboard (blessed-like, zero deps)
└── validator.js  # URL detection, format validation, format definitions
```

### Key Design Decisions

- **Zero external UI deps** — TUI built with ANSI escape codes only
- **Sequential downloads** — Preserves playlist order, simpler error handling
- **AbortController** — Native signal handling for graceful cancellation
- **Profile-based config** — Extensible, user-customizable presets
- **Auto-detection** — One CLI for playlists, videos, and Spotify

---

## Contributing

Contributions are welcome! Please follow these steps:

1. **Fork** the repository
2. **Create a feature branch**: `git checkout -b feature/my-feature`
3. **Make your changes** with clear, focused commits
4. **Run tests**: `npm test`
5. **Submit a Pull Request** with a clear description

### Code Style

- ES modules not used (CommonJS for Node.js compatibility)
- No external UI frameworks (ANSI-only TUI)
- Error classes for typed error handling
- JSDoc comments for public functions

### Running Tests

```bash
npm test
```

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Legal / Responsible Use

Download content only when you have the right or permission to do so. Respect copyright, privacy, and YouTube's Terms of Service. The author of this tool is not responsible for misuse.

---

**Made with ❤️ for the developer community**#   y t - p l a y l i s t - d o w n l o a d e r  
 