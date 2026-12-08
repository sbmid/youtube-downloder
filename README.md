# YouTube & YouTube Music Search + Downloader API

A lightweight REST API to **search YouTube Music** and **download YouTube / YouTube Music audio (`mp3`) & video (`mp4`)** using pure JavaScript (`youtubei.js`) and pure HTTPS JSON requests (no `yt-dlp` binary, no HTML element scraping). Ready to run locally or deploy to **Vercel** as a *Serverless Function*.

---

## <img src="https://api.iconify.design/lucide/list.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Table of Contents
- [Features](#features)
- [Installation & Running Locally](#installation--running-locally)
- [API Endpoints](#api-endpoints)
- [Response Examples](#response-examples)
- [Error Response Examples](#error-response-examples)
- [Deploy to Vercel](#deploy-to-vercel)

---

## <img src="https://api.iconify.design/lucide/sparkles.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Features
- **YouTube Music Search**: Search tracks, artists, albums, duration, thumbnails, and direct `music.youtube.com` links without a Google API key.
- **MP3 & MP4 Downloader**: Multi-provider pure JS + HTTPS JSON API (`innertube`, `ytmp3`, `y2mate`) with automatic fallback (`?provider=auto|innertube|ytmp3|y2mate`).
- **Serverless Ready**: Zero external binaries (`yt-dlp` / `ffmpeg` not required), configured for Vercel (`vercel.json`).

---

## <img src="https://api.iconify.design/lucide/rocket.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Installation & Running Locally

1. Make sure **Node.js >= 18** is installed.
2. Navigate to the project folder and install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
   *(Or `npm run dev` for development mode with auto-restart.)*
4. The server will run at `http://localhost:3000`.

---

## <img src="https://api.iconify.design/lucide/radio.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> API Endpoints

### 1. Health / Status Check
```http
GET /
```

### 2. List Providers & Formats
```http
GET /api/providers
```

### 3. Search YouTube Music
```http
GET /api/search?q=<QUERY>&type=song&limit=10
```

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `q` | Yes | - | Search query (song title, artist, etc.) |
| `type` | No | `song` | Search type (`song`, `video`, `album`, `artist`, `playlist`) |
| `limit` | No | `10` | Max results (up to `25`) |

### 4. Play (Search + Download in One Request — Bot Ready)
```http
GET /api/play?q=<QUERY>&format=mp3&provider=auto
```

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `q` | Yes | - | Song title / artist query |
| `format` | No | `mp3` | Output format: `mp3` or `mp4` |
| `provider` | No | `auto` | Provider: `auto`, `innertube`, `ytmp3`, `y2mate` |

### 5. Download Audio / Video
```http
GET /api/youtube?url=<YOUTUBE_URL_OR_ID>&format=mp3&provider=auto
```

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `url` | Yes | - | YouTube / YouTube Music URL or 11-char Video ID |
| `format` | No | `mp3` | Output format: `mp3` or `mp4` |
| `provider` | No | `auto` | Provider: `auto`, `innertube`, `ytmp3`, `y2mate` |

---

## <img src="https://api.iconify.design/lucide/package.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Response Examples

### 1. Search (`GET /api/search?q=never+gonna+give+you+up&limit=2`)
```json
{
  "status": "success",
  "query": "never gonna give you up",
  "type": "song",
  "count": 2,
  "results": [
    {
      "id": "lYBUbBu4W08",
      "title": "Never Gonna Give You Up",
      "artists": "Rick Astley",
      "album": "Whenever You Need Somebody",
      "duration": "3:34",
      "thumbnail": "https://...",
      "url": "https://music.youtube.com/watch?v=lYBUbBu4W08"
    }
  ]
}
```

### 2. Play (`GET /api/play?q=never+gonna+give+you+up&format=mp3`)
```json
{
  "status": "success",
  "provider": "y2mate",
  "videoInfo": {
    "id": "lYBUbBu4W08",
    "title": "Never Gonna Give You Up",
    "artists": "Rick Astley",
    "album": "Whenever You Need Somebody",
    "duration": "3:34",
    "thumbnail": "https://...",
    "url": "https://music.youtube.com/watch?v=lYBUbBu4W08"
  },
  "download": {
    "format": "mp3",
    "url": "https://..."
  }
}
```

### 3. Download (`GET /api/youtube?url=https://music.youtube.com/watch?v=lYBUbBu4W08&format=mp3`)
```json
{
  "status": "success",
  "provider": "y2mate",
  "videoInfo": {
    "id": "lYBUbBu4W08",
    "title": "Rick Astley - Never Gonna Give You Up",
    "thumbnail": "https://i.ytimg.com/vi/lYBUbBu4W08/hqdefault.jpg",
    "url": "https://music.youtube.com/watch?v=lYBUbBu4W08"
  },
  "download": {
    "format": "mp3",
    "url": "https://..."
  }
}
```

---

## <img src="https://api.iconify.design/lucide/alert-triangle.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Error Response Examples

- **Missing `q` or `url` (`400`):**
  ```json
  {
    "status": "error",
    "message": "The 'url' parameter is required. Example: /api/youtube?url=YOUTUBE_URL&format=mp3&provider=auto"
  }
  ```
- **Invalid URL or ID (`400`):**
  ```json
  {
    "status": "error",
    "code": 400,
    "message": "Invalid YouTube / YouTube Music URL or video ID."
  }
  ```

---

## <img src="https://api.iconify.design/lucide/globe.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Deploy to Vercel
1. Push this repository to GitHub.
2. Open [Vercel](https://vercel.com/), click **New Project**, and import this repository.
3. Click **Deploy** (routing is already configured in `vercel.json`).
