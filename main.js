const { app, BrowserWindow, ipcMain, dialog, shell, Menu, clipboard, net, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const curl = require('./curl');

let ffmpegPath = null;
try {
  ffmpegPath = require('ffmpeg-static');
  if (ffmpegPath) ffmpegPath = ffmpegPath.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
} catch (e) {
  ffmpegPath = null;
}

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

let win = null;
let cancelled = false;
const controllers = new Set();

/* ------------------------------ settings ------------------------------ */
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function defaultSettings() {
  return {
    lang: 'ar',
    folder: path.join(app.getPath('music'), 'Suno Downloader'),
    formats: { mp3: true, m4a: false, wav: false },
    cover: true,
    video: false,
    lyrics: true,
    json: false,
    embed: true,
  };
}
function loadSettings() {
  try {
    return Object.assign(defaultSettings(), JSON.parse(fs.readFileSync(settingsFile(), 'utf8')));
  } catch (e) {
    return defaultSettings();
  }
}
function saveSettings(s) {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2));
  } catch (e) {
    /* ignore */
  }
}

/* ------------------------------ helpers ------------------------------ */
function sanitize(name) {
  return (
    String(name || '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^\.+/, '')
      .trim()
      .slice(0, 120) || 'Suno Song'
  );
}

function uniquePath(dir, base, ext) {
  let p = path.join(dir, base + ext);
  let n = 2;
  while (fs.existsSync(p)) {
    p = path.join(dir, `${base} (${n})${ext}`);
    n++;
  }
  return p;
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function metaTag(html, prop) {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
  if (a) return decodeEntities(a[1]);
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i').exec(html);
  return b ? decodeEntities(b[1]) : '';
}

// Primary: system curl with Chrome-like headers (passes Cloudflare). Fallback: Chromium net stack.
async function httpGet(url, opts = {}) {
  try {
    const extra = Object.assign({ Accept: '*/*' }, opts.headers || {});
    const r = await curl.curlText(url, curl.chromeHeaders(extra), Math.ceil((opts.timeout || 25000) / 1000));
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      url: r.url,
      text: async () => r.body,
      json: async () => JSON.parse(r.body),
    };
  } catch (e) {
    return httpGetNet(url, opts);
  }
}

async function httpGetNet(url, opts = {}) {
  const ctrl = new AbortController();
  controllers.add(ctrl);
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 25000);
  try {
    return await net.fetch(url, {
      redirect: 'follow',
      headers: { ...DL_HEADERS, ...(opts.headers || {}) },
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
    controllers.delete(ctrl);
  }
}

/* ------------------------------ parsing ------------------------------ */
function parseInput(text) {
  const tokens = String(text || '')
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const out = [];
  const seen = new Set();
  for (const raw of tokens) {
    let item = null;
    const uuid = UUID_RE.exec(raw);
    const short = /suno\.com\/s\/([A-Za-z0-9_-]+)/i.exec(raw);
    if (short) item = { kind: 'short', value: short[1], raw };
    else if (uuid) item = { kind: 'id', value: uuid[0].toLowerCase(), raw };
    else item = { kind: 'bad', value: raw, raw };
    const key = item.kind + ':' + item.value;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function resolveShort(code) {
  const res = await httpGet(`https://suno.com/s/${code}`);
  let m = UUID_RE.exec(res.url || '');
  if (m) return m[0].toLowerCase();
  const html = await res.text();
  m = UUID_RE.exec(metaTag(html, 'og:url')) || UUID_RE.exec(html);
  if (m) return m[0].toLowerCase();
  throw new Error('NOT_RESOLVED');
}

async function getInfo(id) {
  const info = {
    id,
    title: '',
    artist: '',
    lyrics: '',
    tags: '',
    created: '',
    duration: 0,
    image: `https://cdn2.suno.ai/image_large_${id}.jpeg`,
    audio: `https://cdn1.suno.ai/${id}.mp3`,
    video: `https://cdn1.suno.ai/${id}.mp4`,
    url: `https://suno.com/song/${id}`,
  };
  let got = false;
  try {
    const res = await httpGet(`https://studio-api.prod.suno.com/api/clip/${id}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const j = await res.json();
      info.title = j.title || '';
      info.artist = j.display_name || j.handle || '';
      info.created = j.created_at || '';
      const md = j.metadata || {};
      info.lyrics = md.prompt || '';
      info.tags = md.tags || '';
      info.duration = md.duration || 0;
      if (j.image_large_url) info.image = j.image_large_url;
      else if (j.image_url) info.image = j.image_url;
      if (j.audio_url) info.audio = j.audio_url;
      if (j.video_url) info.video = j.video_url;
      got = true;
    }
  } catch (e) {
    /* fall through to HTML */
  }
  if (!got || !info.title) {
    try {
      const res = await httpGet(`https://suno.com/song/${id}`);
      if (res.ok) {
        const html = await res.text();
        const t = metaTag(html, 'og:title');
        if (t && !info.title) info.title = t.replace(/\s*\|\s*Suno\s*$/i, '');
        const img = metaTag(html, 'og:image');
        if (img && !info.image) info.image = img;
        const aud = metaTag(html, 'og:audio');
        if (aud) info.audio = aud;
        const desc = metaTag(html, 'og:description');
        if (desc && !info.tags) info.tags = desc;
        got = got || !!t;
      }
    } catch (e) {
      /* ignore */
    }
  }
  if (!got) {
    // verify that the CDN file exists at least
    try {
      const head = await httpGet(info.audio, { headers: { Range: 'bytes=0-1' } });
      if (!head.ok && head.status !== 206) throw new Error('NOT_FOUND');
    } catch (e) {
      throw new Error('NOT_FOUND');
    }
  }
  if (!info.title) info.title = 'Suno ' + id.slice(0, 8);
  return info;
}

/* ----------------------------- downloading ----------------------------- */
const DL_HEADERS = {
  'User-Agent': UA,
  Referer: 'https://suno.com/',
  Origin: 'https://suno.com',
  Accept: '*/*',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Preferred method: system curl (Chrome-like headers, HTTP/2) — same technique as the SunoDown backend
async function downloadCurl(url, dest, onPct) {
  const ctrl = { abort: () => {} };
  controllers.add(ctrl);
  try {
    await curl.curlDownload(url, dest, onPct, (kill) => {
      ctrl.abort = kill;
    });
  } catch (e) {
    if (cancelled) throw new Error('CANCELLED');
    throw e;
  } finally {
    controllers.delete(ctrl);
  }
}

// Last resort: download through a hidden Chromium window, exactly like a browser "save file" action
function browserDownload(url, dest, onPct) {
  return new Promise((resolve, reject) => {
    const hidden = new BrowserWindow({ show: false, width: 200, height: 200, webPreferences: { sandbox: true } });
    const ses = hidden.webContents.session;
    let finished = false;
    let currentItem = null;
    const finish = (err) => {
      if (finished) return;
      finished = true;
      clearInterval(watch);
      clearTimeout(timer);
      ses.removeListener('will-download', handler);
      try {
        if (!hidden.isDestroyed()) hidden.destroy();
      } catch (_) {}
      if (err) {
        try {
          fs.unlinkSync(dest);
        } catch (_) {}
        reject(err);
      } else resolve();
    };
    const handler = (_event, item) => {
      const chain = item.getURLChain ? item.getURLChain() : [item.getURL()];
      if (!chain.includes(url) && item.getURL() !== url) return;
      currentItem = item;
      item.setSavePath(dest);
      item.on('updated', () => {
        const total = item.getTotalBytes();
        if (total && onPct) onPct(item.getReceivedBytes() / total);
      });
      item.once('done', (_e, state) => {
        if (state === 'completed') finish();
        else finish(new Error(cancelled ? 'CANCELLED' : 'browser download ' + state));
      });
    };
    const watch = setInterval(() => {
      if (cancelled && currentItem) {
        try {
          currentItem.cancel();
        } catch (_) {}
      } else if (cancelled) finish(new Error('CANCELLED'));
    }, 300);
    const timer = setTimeout(() => finish(new Error('browser download timeout')), 180000);
    ses.on('will-download', handler);
    try {
      hidden.webContents.downloadURL(url);
    } catch (e) {
      finish(e);
    }
  });
}

// accepts a single URL or a list of candidate URLs (tried in order)
async function downloadTo(urls, dest, onPct) {
  const list = [...new Set([].concat(urls).filter(Boolean))];
  const failures = [];
  for (const u of list) {
    for (const mode of ['curl', 'browser', 'plain', 'chromium']) {
      try {
        if (mode === 'curl') await downloadCurl(u, dest, onPct);
        else if (mode === 'chromium') await browserDownload(u, dest, onPct);
        else await downloadOne(u, dest, onPct, mode === 'plain');
        return;
      } catch (e) {
        if (cancelled || e.message === 'CANCELLED') throw e;
        let host = u;
        try {
          const x = new URL(u);
          host = x.host + x.pathname.slice(0, 18);
        } catch (_) {}
        failures.push(`${host} [${mode}] → ${e.message}`);
      }
    }
  }
  const err = new Error(failures.join(' | ') || 'No URL');
  try {
    fs.appendFileSync(
      path.join(app.getPath('userData'), 'debug.log'),
      `[${new Date().toISOString()}] ${list.join(' , ')}\n   ${failures.join('\n   ')}\n`
    );
  } catch (_) {}
  throw err;
}

async function downloadOne(url, dest, onPct, bare) {
  const ctrl = new AbortController();
  controllers.add(ctrl);
  try {
    // "bare" = plain GET like the open-source Suno downloaders (no Referer/Origin); marker header is stripped in the session hook
    const headers = bare ? { 'X-Bare': '1' } : DL_HEADERS;
    const res = await net.fetch(url, { headers, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length')) || 0;
    let got = 0;
    const body = Readable.fromWeb(res.body);
    body.on('data', (c) => {
      got += c.length;
      if (total && onPct) onPct(got / total);
    });
    await pipeline(body, fs.createWriteStream(dest));
  } catch (e) {
    try {
      fs.unlinkSync(dest);
    } catch (_) {}
    if (cancelled) throw new Error('CANCELLED');
    throw e;
  } finally {
    controllers.delete(ctrl);
  }
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath || !fs.existsSync(ffmpegPath)) return reject(new Error('FFMPEG_MISSING'));
    const p = spawn(ffmpegPath, ['-y', '-hide_banner', '-loglevel', 'error', ...args]);
    let err = '';
    p.stderr.on('data', (d) => {
      err += d.toString();
      if (err.length > 4000) err = err.slice(-4000);
    });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg: ' + err.trim().split('\n').pop()))));
    const check = setInterval(() => {
      if (cancelled) {
        clearInterval(check);
        p.kill('SIGKILL');
      }
    }, 300);
    p.on('close', () => clearInterval(check));
  });
}

function metaArgs(info, embed) {
  if (!embed) return [];
  const a = ['-metadata', `title=${info.title}`];
  if (info.artist) a.push('-metadata', `artist=${info.artist}`, '-metadata', `album_artist=${info.artist}`);
  a.push('-metadata', 'album=Suno');
  if (info.tags) a.push('-metadata', `genre=${String(info.tags).slice(0, 120)}`);
  if (info.created) a.push('-metadata', `date=${String(info.created).slice(0, 10)}`);
  a.push('-metadata', `comment=${info.url}`);
  if (info.lyrics) a.push('-metadata', `lyrics=${info.lyrics}`);
  return a;
}

async function encode(fmt, src, coverPath, dest, info, embed) {
  const withCover = embed && coverPath && fs.existsSync(coverPath);
  const meta = metaArgs(info, embed);
  if (fmt === 'mp3') {
    const args = ['-i', src];
    if (withCover) args.push('-i', coverPath, '-map', '0:a', '-map', '1:v', '-c:v', 'copy');
    else args.push('-map', '0:a');
    args.push('-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3', '-write_id3v1', '1');
    if (withCover)
      args.push('-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)');
    args.push(...meta, dest);
    return runFfmpeg(args);
  }
  if (fmt === 'm4a') {
    const args = ['-i', src];
    if (withCover)
      args.push('-i', coverPath, '-map', '0:a', '-map', '1:v', '-c:v', 'copy', '-disposition:v:0', 'attached_pic');
    else args.push('-map', '0:a');
    args.push('-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', ...meta, '-f', 'ipod', dest);
    return runFfmpeg(args);
  }
  if (fmt === 'wav') {
    return runFfmpeg(['-i', src, '-map', '0:a', '-c:a', 'pcm_s24le', ...meta, dest]);
  }
  throw new Error('BAD_FORMAT');
}

function toLrcFriendly(text) {
  return String(text || '').replace(/\r\n/g, '\n');
}

async function processItem(info, opts, send) {
  const id = info.id;
  const outDir = opts.folder;
  fs.mkdirSync(outDir, { recursive: true });
  const fmts = Object.keys(opts.formats).filter((k) => opts.formats[k]);
  const total = 1 + fmts.length + (opts.cover ? 1 : 0) + (opts.video ? 1 : 0) + (opts.lyrics ? 1 : 0) + (opts.json ? 1 : 0);
  let done = 0;
  const files = [];
  const tick = (stage, frac = 0) => send({ id, status: 'working', stage, pct: Math.min(0.99, (done + frac) / total) });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'suno-'));
  const src = path.join(tmp, 'source.mp3');
  const coverTmp = path.join(tmp, 'cover.jpg');
  const base = sanitize(info.artist ? `${info.artist} - ${info.title}` : info.title);
  try {
    tick('audio');
    await downloadTo(
      [
        info.audio,
        `https://cdn1.suno.ai/${id}.mp3`,
        `https://cdn2.suno.ai/${id}.mp3`,
        `https://audiopipe.suno.ai/?item_id=${id}`,
      ],
      src,
      (f) => tick('audio', f)
    );
    done++;

    let haveCover = false;
    if (opts.cover || opts.embed) {
      try {
        tick('cover');
        await downloadTo(
          [info.image, `https://cdn2.suno.ai/image_large_${id}.jpeg`, `https://cdn2.suno.ai/image_${id}.jpeg`],
          coverTmp
        );
        haveCover = fs.existsSync(coverTmp) && fs.statSync(coverTmp).size > 1000;
      } catch (e) {
        if (cancelled) throw e;
        haveCover = false;
      }
    }
    if (opts.cover) {
      if (haveCover) {
        const dest = uniquePath(outDir, base, '.jpg');
        fs.copyFileSync(coverTmp, dest);
        files.push(dest);
      }
      done++;
    }

    for (const fmt of fmts) {
      if (cancelled) throw new Error('CANCELLED');
      tick(fmt);
      const dest = uniquePath(outDir, base, '.' + fmt);
      await encode(fmt, src, haveCover ? coverTmp : null, dest, info, opts.embed);
      files.push(dest);
      done++;
    }

    if (opts.video) {
      if (cancelled) throw new Error('CANCELLED');
      tick('video');
      try {
        const dest = uniquePath(outDir, base, '.mp4');
        await downloadTo([info.video, `https://cdn1.suno.ai/${id}.mp4`], dest, (f) => tick('video', f));
        files.push(dest);
      } catch (e) {
        if (cancelled) throw e;
        /* video is not always available */
      }
      done++;
    }

    if (opts.lyrics) {
      tick('lyrics');
      if (info.lyrics) {
        const dest = uniquePath(outDir, base, '.txt');
        fs.writeFileSync(dest, toLrcFriendly(info.lyrics), 'utf8');
        files.push(dest);
      }
      done++;
    }

    if (opts.json) {
      tick('json');
      const dest = uniquePath(outDir, base, '.json');
      fs.writeFileSync(dest, JSON.stringify(info, null, 2), 'utf8');
      files.push(dest);
      done++;
    }
    return files;
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch (e) {
      /* ignore */
    }
  }
}

/* -------------------------------- IPC -------------------------------- */
function sendToWin(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

ipcMain.handle('app:init', () => ({
  settings: loadSettings(),
  ffmpeg: !!(ffmpegPath && fs.existsSync(ffmpegPath)),
  version: app.getVersion(),
}));
ipcMain.handle('settings:save', (_e, s) => {
  saveSettings(s);
  return true;
});
ipcMain.handle('clipboard:read', () => clipboard.readText());
ipcMain.handle('dialog:folder', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('shell:open', async (_e, p) => {
  if (!p) return false;
  try {
    fs.mkdirSync(p, { recursive: true });
  } catch (e) {}
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    shell.showItemInFolder(p);
    return true;
  }
  return (await shell.openPath(p)) === '';
});
ipcMain.handle('shell:external', (_e, u) => {
  if (/^https:\/\//i.test(u)) shell.openExternal(u);
  return true;
});

ipcMain.handle('songs:fetch', async (_e, text) => {
  cancelled = false;
  const parsed = parseInput(text);
  const results = [];
  let idx = 0;
  const worker = async () => {
    while (idx < parsed.length) {
      const i = idx++;
      const p = parsed[i];
      try {
        if (p.kind === 'bad') throw new Error('BAD_LINK');
        const id = p.kind === 'short' ? await resolveShort(p.value) : p.value;
        const info = await getInfo(id);
        results[i] = { ok: true, info };
      } catch (e) {
        results[i] = { ok: false, raw: p.raw, error: e.name === 'AbortError' ? 'TIMEOUT' : e.message || 'ERROR' };
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  // de-duplicate by id after short-link resolution
  const seen = new Set();
  return results.filter((r) => {
    if (!r.ok) return true;
    if (seen.has(r.info.id)) return false;
    seen.add(r.info.id);
    return true;
  });
});

ipcMain.handle('songs:download', async (_e, payload) => {
  cancelled = false;
  const { songs, options } = payload;
  const queue = [...songs];
  const summary = [];
  const worker = async () => {
    while (queue.length && !cancelled) {
      const info = queue.shift();
      sendToWin('download:progress', { id: info.id, status: 'working', stage: 'audio', pct: 0 });
      try {
        const files = await processItem(info, options, (d) => sendToWin('download:progress', d));
        sendToWin('download:progress', { id: info.id, status: 'done', pct: 1, files });
        summary.push({ id: info.id, ok: true });
      } catch (e) {
        const msg = e.message || 'ERROR';
        sendToWin('download:progress', {
          id: info.id,
          status: msg === 'CANCELLED' ? 'cancelled' : 'error',
          error: msg,
          pct: 0,
        });
        summary.push({ id: info.id, ok: false, error: msg });
      }
    }
  };
  await Promise.all([worker(), worker()]);
  if (cancelled) {
    for (const info of queue) sendToWin('download:progress', { id: info.id, status: 'cancelled', pct: 0 });
  }
  return summary;
});

ipcMain.handle('songs:cancel', () => {
  cancelled = true;
  for (const c of controllers) {
    try {
      c.abort();
    } catch (e) {}
  }
  return true;
});

/* -------------------------------- window -------------------------------- */
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1120,
    height: 820,
    minWidth: 860,
    minHeight: 620,
    backgroundColor: '#0f172a',
    title: 'Suno Downloader Pro',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  win.on('closed', () => (win = null));
}

app.whenReady().then(() => {
  // Chromium network stack + browser-like Referer/Origin for Suno hosts (avoids hotlink / bot 403s)
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.suno.ai/*', 'https://*.suno.com/*'] },
    (details, cb) => {
      const h = details.requestHeaders;
      const bareKey = Object.keys(h).find((k) => k.toLowerCase() === 'x-bare');
      if (bareKey) {
        delete h[bareKey];
        for (const k of Object.keys(h)) if (/^(referer|origin)$/i.test(k)) delete h[k];
      } else {
        h['Referer'] = 'https://suno.com/';
        h['Origin'] = 'https://suno.com';
      }
      h['User-Agent'] = UA;
      cb({ requestHeaders: h });
    }
  );
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
