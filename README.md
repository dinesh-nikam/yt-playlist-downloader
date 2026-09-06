<div align="center">

# ⚡ YouTube Playlist Downloader

**A sleek, resilient, zero-dependency terminal power tool for downloading YouTube playlists, single videos, and Spotify tracks in pristine quality.**

[![Version](https://img.shields.io/badge/version-1.2.0-3b82f6.svg?style=for-the-badge&logo=semver&logoColor=white)](https://github.com/dinesh-nikam/yt-playlist-downloader/releases)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-22c55e.svg?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![yt-dlp](https://img.shields.io/badge/powered%20by-yt--dlp-ff0000.svg?style=for-the-badge&logo=youtube&logoColor=white)](https://github.com/yt-dlp/yt-dlp)
[![FFmpeg](https://img.shields.io/badge/engine-FFmpeg-007808.svg?style=for-the-badge&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![License](https://img.shields.io/badge/license-MIT-6366f1.svg?style=for-the-badge)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-21%20passing-10b981.svg?style=for-the-badge&logo=githubactions&logoColor=white)](test/)

<p align="center">
  <a href="#-key-features"><b>Key Features</b></a> •
  <a href="#-quick-start"><b>Quick Start</b></a> •
  <a href="#-interactive-tui-demo"><b>TUI Demo</b></a> •
  <a href="#-cli-cheatsheet--recipes"><b>CLI Recipes</b></a> •
  <a href="#-formats--codecs"><b>Formats</b></a> •
  <a href="#-configuration--profiles"><b>Profiles</b></a> •
  <a href="#-architecture"><b>Architecture</b></a> •
  <a href="#-troubleshooting"><b>Troubleshooting</b></a>
</p>

</div>

---

## 💡 Overview

**YouTube Playlist Downloader** is a high-performance, developer-friendly command-line utility built on top of **Node.js**, **`yt-dlp`**, and **FFmpeg**. It effortlessly converts and archives YouTube playlists, standalone videos, and Spotify links into ordered, high-bitrate video or audio files.

Equipped with an **ANSI live streaming dashboard**, **intelligent source auto-detection**, **profile presets**, and **fault-tolerant retries**, it guarantees seamless downloads even when dealing with massive 200+ video queues or unstable network conditions.

---

## ✨ Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🎯 Multi-Source Auto-Detection</h3>
      <p>Seamlessly accepts YouTube playlists (preserving exact track order), single video URLs, and Spotify tracks/albums/playlists (matched and downloaded via YouTube search).</p>
    </td>
    <td width="50%" valign="top">
      <h3>🖥️ Zero-Dependency ANSI TUI</h3>
      <p>A responsive, real-time terminal dashboard featuring live percentage bars, transfer speeds, dynamic ETA counters, and a scrollable queue viewport without heavy UI libraries.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎵 Studio-Quality Audio & Video</h3>
      <p>Extract crystal-clear <b>MP3 (VBR 0)</b> and <b>M4A (AAC)</b> audio, or remux up to <b>1080p H.264 / WebM VP9</b> video with synced stereo audio streams.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Resilient & Fault-Tolerant</h3>
      <p>Automatically detects and skips deleted, private, or geo-restricted tracks without stalling the batch queue. Includes native <code>SIGINT</code> cleanup on abort.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎛️ Config Profiles & Presets</h3>
      <p>Switch instantly between <code>music</code>, <code>archive</code>, and <code>default</code> configurations. Store custom output directories, timeouts, and retry policies.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🤖 Headless & Automation Ready</h3>
      <p>Pass arguments directly via flags with <code>--plain</code> output mode for seamless integration with bash scripts, background worker queues, and cron jobs.</p>
    </td>
  </tr>
</table>

---

## 🖥️ Interactive TUI Demo

Experience real-time feedback with dynamic progress bars, throughput metrics, and queue status:

```text
┌────────────────────────────────────────────────────────────────────────┐
│  ● ● ●  Terminal — yt-playlist-downloader                              │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ╔══════════════════════════════════════════════════════════════════╗  │
│  ║ 🎬 YouTube Playlist Downloader                                   ║  │
│  ╚══════════════════════════════════════════════════════════════════╝  │
│                                                                        │
│  Playlist: Synthwave Chill 2026 (25 items)                             │
│                                                                        │
│  ┌─ Now Downloading ────────────────────────────────────────────────┐  │
│  │ [003] HOME - Resonance (Remastered)                              │  │
│  │ ████████████████████░░░░░░░░░░ 72%                               │  │
│  │ Speed: 2.8 MiB/s  ETA: 00:04                                     │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                        │
│  ┌─ Queue ──────────────────────────────────────────────────────────┐  │
│  │ #    Title                             Status     Speed          │  │
│  │ 001  Kavinsky - Nightcall              ✓ done     3.4 MiB/s      │  │
│  │ 002  Lorn - Acid Rain                  ✓ done     2.9 MiB/s      │  │
│  │ 003  HOME - Resonance                  ↻ 72%      2.8 MiB/s      │  │
│  │ 004  M83 - Midnight City               ○ pending  —              │  │
│  │ 005  The Midnight - Sunset             ○ pending  —              │  │
│  │ ... and 20 more items                                            │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                        │
│  Downloaded: 2  |  Failed: 0  |  Skipped: 0  |  Total: 25              │
│  Press Ctrl+C to abort.                                                │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

> **Tip:** Running in a Docker container or CI pipeline? Pass `--plain` to disable interactive cursor manipulation and output clean, parseable text logs.

---

## 📋 System Requirements

| Prerequisite | Minimum Version | Notes |
|:---|:---|:---|
| **Node.js** | `>= 18.0.0` | Required for native fetch & test runner support |
| **FFmpeg** | Any modern release | Required for remuxing streams and audio conversions |
| **Python** | `>= 3.9` | Required by the internal `yt-dlp` binary engine |

### 🛠️ FFmpeg Setup

FFmpeg must be accessible on your system `PATH`:

```bash
# Windows (via winget, Chocolatey, or Scoop)
winget install Gyan.FFmpeg
# or: choco install ffmpeg
# or: scoop install ffmpeg

# macOS (via Homebrew)
brew install ffmpeg

# Linux (Debian / Ubuntu / Pop!_OS)
sudo apt update && sudo apt install ffmpeg

# Linux (Fedora / RHEL)
sudo dnf install ffmpeg

# Linux (Arch / Manjaro)
sudo pacman -S ffmpeg
```

Verify your installation:
```bash
ffmpeg -version
```

---

## 🚀 Quick Start

### 1. Clone & Install

```bash
# Clone the repository
git clone https://github.com/dinesh-nikam/yt-playlist-downloader.git
cd yt-playlist-downloader

# Install dependencies (automatically fetches yt-dlp binary)
npm install
```

### 2. Launch Interactive Wizard

```bash
npm start
# or: node src/cli.js
```

Follow the visual on-screen prompt:
1. 🔗 **Paste URL** — YouTube playlist, video, or Spotify track
2. 🎚️ **Select Format** — Choose from 7 optimized audio/video presets
3. 📂 **Confirm Destination** — Pick your save folder or hit `Enter` for defaults
4. 🚀 **Stream & Enjoy** — Watch the real-time queue download your media!

---

## ⚡ CLI Cheatsheet & Recipes

Automate downloads or integrate with your existing shell scripts using non-interactive CLI flags:

### 🎵 High-Bitrate MP3 Music Archive
```bash
# Download a complete YouTube music playlist as 320k/VBR0 MP3s
node src/cli.js -u "https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf" -f mp3 -o ./music
```

### 🎬 1080p HD Video Archival
```bash
# Save a single video in pristine 1080p MP4 container
node src/cli.js -u "https://www.youtube.com/watch?v=dQw4w9WgXcQ" -f 1080p -o ./videos
```

### 🎧 Spotify Track to Local MP3
```bash
# Automatically finds the best YouTube matching stream and converts to MP3
node src/cli.js -u "https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh" -f mp3 -o ./spotify
```

### 🤖 Headless Pipeline / Script Mode
```bash
# Plain text streaming output with no ANSI screen redraws
node src/cli.js -u "https://www.youtube.com/watch?v=dQw4w9WgXcQ" -f 720p --plain -o ./dist
```

### 📁 Preset Profile Execution
```bash
# Execute using the custom 'archive' profile (high retries, 60s timeout)
node src/cli.js -u "https://www.youtube.com/playlist?list=..." -p archive
```

---

## 🎛️ CLI Options Reference

| Flag | Shorthand | Type | Description | Default |
|:---|:---:|:---:|:---|:---|
| `--url <url>` | `-u` | `string` | Target YouTube playlist, YouTube video, or Spotify URL | `Interactive prompt` |
| `--format <id>` | `-f` | `string` | Format ID or shortcut (`best-mp4`, `1080p`, `mp3`, etc.) | Profile format |
| `--output <dir>` | `-o` | `path` | Destination folder for completed files | Profile output directory |
| `--profile <name>`| `-p` | `string` | Apply a pre-configured settings profile | `default` |
| `--config <path>` | `-c` | `path` | Explicit path to a custom `config.json` | OS user config path |
| `--plain` | | `boolean` | Disable ANSI TUI dashboard (plain stream logging) | `false` |
| `--list-profiles` | | `boolean` | Print all configured profiles and exit | — |
| `--help` | `-h` | `boolean` | Display CLI manual and flag details | — |
| `--version` | `-v` | `boolean` | Print current package release version | — |

---

## 📦 Formats & Codecs

The downloader contains carefully tuned format selectors that guarantee optimal video and audio multiplexing without re-encoding delays whenever possible:

| # | Format ID | Aliases | Container | Video Codec | Audio Codec | Best For |
|:-:|:---|:---|:---:|:---:|:---:|:---|
| `1` | `best-mp4` | `1`, `best`, `mp4` | `.mp4` | H.264 (Best) | AAC | **Universal compatibility & maximum quality** (Default) |
| `2` | `1080p` | `2`, `1080` | `.mp4` | H.264 (≤1080p) | AAC | Full HD balanced file sizes |
| `3` | `720p` | `3`, `720` | `.mp4` | H.264 (≤720p) | AAC | Quick downloads, mobile devices |
| `4` | `mp3` | `4`, `audio` | `.mp3` | — | MP3 (VBR 0) | **Music libraries & car stereos** |
| `5` | `webm` | `5` | `.webm` | VP9 / AV1 | Opus | Open-source ecosystem & modern browsers |
| `6` | `m4a` | `6`, `aac` | `.m4a` | — | AAC (Direct) | Apple Music / iOS / iTunes lossless container |
| `0` | `original` | `0`, `orig` | *Source* | Best Stream | Best Stream | Zero conversion, purest source payload |

---

## ⚙️ Configuration & Profiles

Custom profiles allow you to define persistent download behavior across workflows.

The configuration file is automatically created on first launch:
- **Windows:** `%APPDATA%\yt-plyist-downloader\config.json`
- **macOS / Linux:** `~/.config/yt-plyist-downloader/config.json`

### Example `config.json`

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
      "outputDir": "~/Music/Playlists",
      "retries": 10
    },
    "archive": {
      "format": "best-mp4",
      "outputDir": "~/Archive/Videos",
      "retries": 20,
      "socketTimeout": 60
    }
  }
}
```

List your available profiles at any time:
```bash
node src/cli.js --list-profiles
```

---

## 🏗️ Architecture

A clean, decoupled pipeline designed for speed, resilience, and strict adherence to UNIX principles:

```mermaid
flowchart TD
    A[Input URL / Flags] --> B{Validator & Auto-Detect}
    B -->|Playlist URL| C[Fetch Playlist Metadata]
    B -->|Single Video URL| D[Fetch Video Metadata]
    B -->|Spotify URL| E[Scrape Metadata & Query YouTube]

    E --> D
    C --> F[Queue State Machine]
    D --> F

    F --> G{UI Renderer Mode}
    G -->|Default| H[ANSI TUI Dashboard]
    G -->|--plain| I[Stream Logger]

    F --> J[yt-dlp Execution Engine]
    J --> K[FFmpeg Multiplexer & Audio Extractor]
    K --> L[Structured Output Destination]
    
    style A fill:#3b82f6,stroke:#1d4ed8,color:#fff
    style B fill:#6366f1,stroke:#4338ca,color:#fff
    style H fill:#10b981,stroke:#047857,color:#fff
    style I fill:#f59e0b,stroke:#b45309,color:#fff
    style L fill:#22c55e,stroke:#15803d,color:#fff
```

### 📂 Directory Structure

```
yt-playlist-downloader/
├── src/
│   ├── cli.js         # Entrypoint, argument parsing & interactive wizard
│   ├── config.js      # Cross-platform profile & configuration store
│   ├── downloader.js  # yt-dlp & FFmpeg process orchestration
│   ├── errors.js      # Typed exception hierarchy
│   ├── filesystem.js  # Directory resolution & path sanitization
│   ├── tui.js         # Raw ANSI live dashboard & progress meters
│   └── validator.js   # URL heuristics & format schema validation
├── test/
│   ├── integration.test.js  # End-to-end pipeline verification
│   └── unit.test.js         # Heuristics & error handling unit tests
├── package.json
└── LICENSE
```

---

## ❓ Troubleshooting

<details>
<summary><b>❌ FFmpeg is not installed or not available in PATH</b></summary>
<br/>

`yt-dlp` requires FFmpeg to merge separate high-definition video and audio streams together, and to convert raw audio into `.mp3`.
1. Make sure you installed FFmpeg (`winget install Gyan.FFmpeg` on Windows, or `brew install ffmpeg` on macOS).
2. Restart your terminal session so new environment variables take effect.
3. Test by running `ffmpeg -version` in your terminal.
</details>

<details>
<summary><b>🔒 Unavailable, deleted, or private videos</b></summary>
<br/>

The downloader is built to be resilient. If an item in a playlist cannot be accessed (e.g. video deleted by uploader, copyright strike, private access), the tool marks it as `skipped`, notes the exact failure reason, and immediately moves to the next track. A breakdown is displayed at the end of the session.
</details>

<details>
<summary><b>🎵 How does Spotify URL conversion work?</b></summary>
<br/>

Spotify stores audio behind proprietary DRM. The downloader extracts artist, track, and album metadata from public Spotify track/album links, generates a high-confidence search query against YouTube Music, and streams the best corresponding audio track directly into MP3/M4A format.
</details>

<details>
<summary><b>🛑 Graceful Cancellation (Ctrl+C)</b></summary>
<br/>

Pressing `Ctrl+C` sends an abort signal through native `AbortController` primitives, immediately killing active child subprocesses and preventing orphaned `.part` files from cluttering your disk.
</details>

---

## 🧪 Testing

The test suite runs natively using Node's built-in test runner:

```bash
# Run all unit and integration tests
npm test
```

---

## 🤝 Contributing

Contributions are warmly welcomed!

1. **Fork** the repository
2. **Create your feature branch**: `git checkout -b feature/amazing-feature`
3. **Commit your changes**: `git commit -m 'feat: add amazing feature'`
4. **Run tests**: `npm test`
5. **Push to branch**: `git push origin feature/amazing-feature`
6. **Open a Pull Request**

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more details.

---

## ⚖️ Legal Disclaimer

This software is an open-source educational utility built to interface with public media streams. Users are solely responsible for ensuring their usage complies with YouTube's Terms of Service, Spotify's Terms of Service, and local copyright regulations.

<div align="center">
  <sub>Built with precision by <a href="https://github.com/dinesh-nikam">Dinesh Nikam</a> & contributors.</sub>
</div>