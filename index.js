/**
 * @file index.js
 * @description YouTube & YouTube Music Search + Downloader REST API (Pure JSON + youtubei.js), ready for Vercel Serverless.
 * @requires Node.js >= 18, express, axios, cors, youtubei.js
 * @author Azrial Galih Prasetyo
 * @instagram @al.sebirumatahari_
 * @telegram @sbmshop
 */

const express = require('express');
const axios = require('axios');
const cors = require('cors');
const { Innertube, Log } = require('youtubei.js');

Log.setLevel(Log.Level.NONE);

const app = express();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT = 20000;
const Y2MATE_API_KEY = 'y2mate_fd4ae1a185f4fa8596382393c91f9025ff1acf3e476dcfaaad25ff507a1caa95';

app.use(cors());
app.use(express.json());

let ytClientPromise = null;
const getYtClient = () => {
    if (!ytClientPromise) {
        ytClientPromise = Innertube.create({ generate_session_locally: true }).catch((err) => {
            ytClientPromise = null;
            throw err;
        });
    }
    return ytClientPromise;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const extractVideoId = (input) => {
    if (!input) return null;
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
    try {
        const u = new URL(input);
        if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
        if (u.searchParams.get('v')) return u.searchParams.get('v');
        const m = u.pathname.match(/\/(shorts|embed|live)\/([a-zA-Z0-9_-]{11})/);
        return m ? m[2] : null;
    } catch {
        return null;
    }
};

const PROVIDERS = {
    async innertube(videoId, format = 'mp3') {
        const yt = await getYtClient();
        const info = await yt.getBasicInfo(videoId, 'IOS');
        const sd = info.streaming_data;
        if (!sd) throw new Error('YouTube IOS client returned no streaming_data');

        let chosen = null;
        if (format === 'mp3') {
            const audios = (sd.adaptive_formats || [])
                .filter((f) => f.mime_type?.includes('audio') && f.url)
                .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
            chosen = audios[0] || null;
        } else {
            const videos = (sd.formats || []).filter((f) => f.url)
                .concat((sd.adaptive_formats || []).filter((f) => f.mime_type?.includes('video/mp4') && f.url))
                .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
            chosen = videos[0] || null;
        }

        const directUrl = chosen?.url || (format === 'mp4' ? sd.hls_manifest_url : null);
        if (!directUrl) throw new Error(`No direct ${format} stream found via Innertube IOS`);

        return {
            status: 'success',
            provider: 'innertube',
            videoInfo: {
                id: videoId,
                title: info.basic_info?.title || null,
                thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                url: `https://music.youtube.com/watch?v=${videoId}`
            },
            download: {
                format,
                mimeType: chosen?.mime_type || null,
                url: directUrl
            }
        };
    },

    async y2mate(videoId, format = 'mp3') {
        const headers = { 'Origin': 'https://y2mate.gs', 'Referer': 'https://y2mate.gs/', 'User-Agent': UA };
        const ts = () => Date.now();

        const auth = await axios.get('https://eta.etacloud.org/api/v1/auth', {
            params: { api_key: Y2MATE_API_KEY, _: ts() },
            headers,
            timeout: TIMEOUT
        });
        if (!auth.data?.key) throw new Error('Y2Mate auth failed');

        const init = await axios.get('https://eta.etacloud.org/api/v1/init', {
            params: { _: ts() },
            headers: { ...headers, Authorization: `Bearer ${auth.data.key}` },
            timeout: TIMEOUT
        });
        if (!init.data?.convertURL) throw new Error('Y2Mate init failed');

        let conv = await axios.get(`${init.data.convertURL}&v=${videoId}&f=${format}&_=${ts()}`, {
            headers,
            timeout: TIMEOUT
        });
        if (conv.data?.redirect === 1 && conv.data?.redirectURL) {
            conv = await axios.get(conv.data.redirectURL, { headers, timeout: TIMEOUT });
        }

        const c = conv.data;
        if (c?.error && c.error !== 0) throw new Error(`Y2Mate convert error (${c.error})`);
        if (!c?.downloadURL) throw new Error('Y2Mate returned no downloadURL');

        // Poll progressURL briefly so the downloadURL is ready to stream immediately
        if (c.progressURL) {
            for (let i = 0; i < 6; i++) {
                const prog = await axios.get(c.progressURL, { headers, timeout: TIMEOUT }).catch(() => null);
                if (prog?.data?.progress >= 3 || prog?.data?.error > 0) break;
                await sleep(1500);
            }
        }

        return {
            status: 'success',
            provider: 'y2mate',
            videoInfo: {
                id: videoId,
                title: c.title || null,
                thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                url: `https://music.youtube.com/watch?v=${videoId}`
            },
            download: {
                format,
                url: c.downloadURL
            }
        };
    }
};

const PROVIDER_NAMES = Object.keys(PROVIDERS);

async function searchMusic(query, type = 'song', limit = 10) {
    const yt = await getYtClient();
    const res = await yt.music.search(query, { type });
    const shelf = res.results?.find((s) => s.contents?.length) || res.contents?.find((s) => s.contents?.length);
    const items = (shelf?.contents || []).slice(0, Math.min(Number(limit) || 10, 25)).map((item) => ({
        id: item.id || null,
        title: item.title || null,
        artists: item.artists?.map((a) => a.name).join(', ') || item.author?.name || null,
        album: item.album?.name || null,
        duration: item.duration?.text || null,
        thumbnail: item.thumbnails?.[0]?.url || item.thumbnail?.contents?.[0]?.url || null,
        url: item.id ? `https://music.youtube.com/watch?v=${item.id}` : null
    }));

    return {
        status: 'success',
        query,
        type,
        count: items.length,
        results: items
    };
}

async function fetchYouTube(input, format = 'mp3', provider = 'auto') {
    const videoId = extractVideoId(input);
    if (!videoId) {
        return { status: 'error', code: 400, message: 'Invalid YouTube / YouTube Music URL or video ID.' };
    }

    const fmt = format.toLowerCase();
    if (!['mp3', 'mp4'].includes(fmt)) {
        return { status: 'error', code: 400, message: "Invalid format. Valid options: 'mp3' or 'mp4'." };
    }

    const target = provider.toLowerCase();
    if (target !== 'auto') {
        if (!PROVIDERS[target]) {
            return {
                status: 'error',
                code: 400,
                message: `Provider '${provider}' is not available. Valid options: auto, ${PROVIDER_NAMES.join(', ')}`
            };
        }
        try {
            return await PROVIDERS[target](videoId, fmt);
        } catch (error) {
            const detail = error.response?.data?.message || error.message;
            console.error(`[index.js -> fetchYouTube] Provider '${target}' failed | id=${videoId} | status=${error.response?.status || 'ERR'} | error=${detail}`);
            return { status: 'error', provider: target, message: detail };
        }
    }

    const errors = [];
    for (const name of PROVIDER_NAMES) {
        try {
            return await PROVIDERS[name](videoId, fmt);
        } catch (error) {
            const detail = error.response?.data?.message || error.message;
            console.error(`[index.js -> fetchYouTube] Fallback '${name}' failed | id=${videoId} | status=${error.response?.status || 'ERR'} | error=${detail}`);
            errors.push(`${name}: ${detail}`);
        }
    }

    return { status: 'error', message: `All providers failed (${errors.join(' | ')})` };
}

app.get('/api/search', async (req, res) => {
    const { q, type = 'song', limit = 10 } = req.query;
    if (!q) {
        return res.status(400).json({
            status: 'error',
            message: "The 'q' parameter is required. Example: /api/search?q=never+gonna+give+you+up"
        });
    }

    try {
        const data = await searchMusic(q, type, limit);
        return res.json(data);
    } catch (error) {
        console.error(`[index.js -> /api/search] Failed | q=${q} | error=${error.message}`);
        return res.status(502).json({ status: 'error', message: error.message });
    }
});

app.get('/api/youtube', async (req, res) => {
    const { url, format = 'mp3', provider = 'auto' } = req.query;
    if (!url) {
        return res.status(400).json({
            status: 'error',
            message: "The 'url' parameter is required. Example: /api/youtube?url=YOUTUBE_URL&format=mp3&provider=auto"
        });
    }

    const data = await fetchYouTube(url, format, provider);
    if (data.status === 'error') {
        return res.status(data.code || 502).json(data);
    }
    return res.json(data);
});

app.get('/api/play', async (req, res) => {
    const { q, format = 'mp3', provider = 'auto' } = req.query;
    if (!q) {
        return res.status(400).json({
            status: 'error',
            message: "The 'q' parameter is required. Example: /api/play?q=never+gonna+give+you+up&format=mp3"
        });
    }

    try {
        const search = await searchMusic(q, 'song', 1);
        const top = search.results[0];
        if (!top?.id) {
            return res.status(404).json({ status: 'error', message: `No song found for query '${q}'.` });
        }

        const dl = await fetchYouTube(top.id, format, provider);
        if (dl.status === 'error') {
            return res.status(dl.code || 502).json(dl);
        }

        return res.json({
            status: 'success',
            provider: dl.provider,
            videoInfo: {
                ...top,
                title: top.title || dl.videoInfo?.title || null
            },
            download: dl.download
        });
    } catch (error) {
        console.error(`[index.js -> /api/play] Failed | q=${q} | error=${error.message}`);
        return res.status(502).json({ status: 'error', message: error.message });
    }
});

app.get('/api/providers', (req, res) => {
    res.json({
        status: 'success',
        default: 'auto',
        providers: PROVIDER_NAMES,
        formats: ['mp3', 'mp4']
    });
});

app.get('/', (req, res) => {
    res.json({
        message: 'YouTube & YouTube Music Search + Downloader API (Pure JSON Request) is active.',
        endpoints: {
            play: '/api/play?q=SONG_NAME&format=mp3&provider=auto',
            search: '/api/search?q=SONG_NAME&type=song&limit=10',
            download: '/api/youtube?url=YOUR_URL&format=mp3&provider=auto',
            providers: '/api/providers'
        },
        availableProviders: ['auto', ...PROVIDER_NAMES]
    });
});

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => console.log(`YouTube Music API Service On at http://localhost:${PORT}`));
}

module.exports = app;
