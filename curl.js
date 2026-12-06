// curl-based HTTP layer.
// Suno's CDN / Cloudflare accepts curl's TLS fingerprint but often blocks Node's (undici) with 403/503.
// macOS ships /usr/bin/curl, so we use it with Chrome-like headers (same approach as the SunoDown backend).
const { execFile, spawn } = require('child_process');
const fs = require('fs');

const CURL = process.platform === 'darwin' ? '/usr/bin/curl' : 'curl';
const MARK = '<<<CURL_STATUS>>>';
const URL_MARK = '<<<CURL_URL>>>';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function chromeHeaders(extra = {}) {
  return {
    'User-Agent': CHROME_UA,
    'Accept-Language': 'en-US,en;q=0.9',
    Origin: 'https://suno.com',
    Referer: 'https://suno.com/',
    'sec-ch-ua': '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'cross-site',
    ...extra,
  };
}

function headerArgs(headers) {
  const a = [];
  for (const [k, v] of Object.entries(headers || {})) a.push('-H', `${k}: ${v}`);
  return a;
}

// GET (text/JSON) → { status, body, url }
function curlText(url, headers, timeoutSec = 25) {
  return new Promise((resolve, reject) => {
    const args = [
      '--silent',
      '--location',
      '--max-redirs',
      '5',
      '--compressed',
      '--max-time',
      String(timeoutSec),
      '--write-out',
      `\n${MARK}%{http_code}${URL_MARK}%{url_effective}`,
      ...headerArgs(headers),
      url,
    ];
    execFile(CURL, args, { maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && err.code === 'ENOENT') return reject(new Error('CURL_MISSING'));
      if (!stdout) return reject(new Error((stderr || '').trim() || (err && err.message) || 'curl failed'));
      const i = stdout.lastIndexOf(`\n${MARK}`);
      if (i === -1) return reject(new Error('curl: marker missing'));
      const tail = stdout.slice(i + 1 + MARK.length);
      const parts = tail.split(URL_MARK);
      resolve({
        status: parseInt(parts[0], 10) || 0,
        body: stdout.slice(0, i),
        url: (parts[1] || url).trim(),
      });
    });
  });
}

// Content-Length via HEAD (0 if unknown)
function curlHeadLength(url, headers) {
  return new Promise((resolve) => {
    execFile(
      CURL,
      ['--silent', '--location', '--max-redirs', '5', '--max-time', '15', '--head', ...headerArgs(headers), url],
      { maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (!stdout) return resolve(0);
        const m = [...String(stdout).matchAll(/content-length:\s*(\d+)/gi)];
        resolve(m.length ? parseInt(m[m.length - 1][1], 10) : 0);
      }
    );
  });
}

// Download to a file. register(killFn) lets the caller cancel. Rejects with Error('HTTP 403') etc.
async function curlDownload(url, dest, onPct, register) {
  const headers = chromeHeaders({ Accept: '*/*' });
  const total = await curlHeadLength(url, headers);
  const attempt = (http2) =>
    new Promise((resolve, reject) => {
      const args = [
        '--silent',
        '--show-error',
        '--location',
        '--max-redirs',
        '5',
        '--max-time',
        '900',
        '--fail',
        '--tcp-nodelay',
        ...(http2 ? ['--http2'] : []),
        '-o',
        dest,
        ...headerArgs(headers),
        url,
      ];
      const proc = spawn(CURL, args);
      if (register) register(() => proc.kill('SIGKILL'));
      let err = '';
      proc.stderr.on('data', (d) => {
        err += d.toString();
        if (err.length > 2000) err = err.slice(-2000);
      });
      const poll = setInterval(() => {
        if (!total || !onPct) return;
        try {
          onPct(Math.min(1, fs.statSync(dest).size / total));
        } catch (_) {}
      }, 300);
      proc.on('error', (e) => {
        clearInterval(poll);
        reject(e.code === 'ENOENT' ? new Error('CURL_MISSING') : e);
      });
      proc.on('close', (code, signal) => {
        clearInterval(poll);
        if (code === 0) return resolve();
        try {
          fs.unlinkSync(dest);
        } catch (_) {}
        if (signal) return reject(new Error('CANCELLED'));
        const m = /error:?\s*(\d{3})/i.exec(err);
        const e = new Error(m ? 'HTTP ' + m[1] : err.trim().split('\n').pop() || 'curl exit ' + code);
        e.curlCode = code;
        e.unsupportedHttp2 = /http2|HTTP\/2|doesn't support/i.test(err) && code !== 22;
        reject(e);
      });
    });
  try {
    await attempt(true);
  } catch (e) {
    if (e.unsupportedHttp2) await attempt(false);
    else throw e;
  }
}

module.exports = { CURL, CHROME_UA, chromeHeaders, curlText, curlHeadLength, curlDownload };
