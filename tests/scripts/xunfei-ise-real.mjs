/**
 * RECURRING: real Xunfei ISE smoke; rerunnable with local keys.
 *
 * Real Xunfei ISE smoke (no simulation).
 * Reads keys from ket2/.env (never prints them), sends a local WAV's PCM
 * (16k/mono/16-bit) for the word "available", and records only the result.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../..');
const env = {};
for (const line of readFileSync(resolve(root, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}
const appid = env.XFYUN_ISE_APPID;
const apikey = env.XFYUN_ISE_APIKEY;
const apisecret = env.XFYUN_ISE_APISECRET;
if (!appid || !apikey || !apisecret) {
  console.error('missing XFYUN_ISE_* in .env');
  process.exit(2);
}

function pcmFromWav(path) {
  const buf = readFileSync(path);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not WAV');
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const start = off + 8;
    if (id === 'fmt ') {
      const fmt = buf.readUInt16LE(start);
      const ch = buf.readUInt16LE(start + 2);
      const rate = buf.readUInt32LE(start + 4);
      const bits = buf.readUInt16LE(start + 14);
      if (fmt !== 1 || ch !== 1 || rate !== 16000 || bits !== 16) {
        throw new Error(`unsupported WAV: fmt=${fmt} ch=${ch} rate=${rate} bits=${bits}`);
      }
    }
    if (id === 'data') return buf.subarray(start, start + size);
    off = start + size + (size % 2);
  }
  throw new Error('data chunk not found');
}

function signUrl() {
  const host = 'ise-api.xfyun.cn';
  const path = '/v2/open-ise';
  const date = new Date().toUTCString();
  const sigOrigin = `host: ${host}\ndate: ${date}\nGET ${path} HTTP/1.1`;
  const sig = createHmac('sha256', apisecret).update(sigOrigin).digest('base64');
  const authOrigin = `api_key="${apikey}", algorithm="hmac-sha256", headers="host date request-line", signature="${sig}"`;
  const authorization = Buffer.from(authOrigin, 'utf8').toString('base64');
  return `wss://${host}${path}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(host)}`;
}

const pcm = pcmFromWav(resolve(__dirname, '../fixtures/available.wav'));
const result = { word: 'available', pcmBytes: pcm.length, startedAt: new Date().toISOString() };
const ws = new WebSocket(signUrl());
let settled = false;
const finish = (v) => {
  if (settled) return;
  settled = true;
  Object.assign(result, v);
  try { ws.close(); } catch {}
  result.finishedAt = new Date().toISOString();
  writeFileSync(resolve(__dirname, '../results/xunfei-ise-real.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
};
setTimeout(() => finish({ ok: false, error: 'timeout' }), 15000);

ws.onopen = () => {
  ws.send(JSON.stringify({
    common: { app_id: appid },
    business: {
      category: 'read_word', sub: 'ise', ent: 'en_vip', tte: 'utf-8', cmd: 'ssb',
      auf: 'audio/L16;rate=16000', aue: 'raw',
      text: '\uFEFF[word]\n' + 'available',
    },
    data: { status: 0, data: '' },
  }));
  const CHUNK = 1280;
  let off = 0;
  let first = true;
  const pump = () => {
    if (settled) return;
    if (ws.bufferedAmount > 262144) { setTimeout(pump, 8); return; }
    if (off < pcm.length) {
      const n = Math.min(CHUNK, pcm.length - off);
      const chunk = pcm.subarray(off, off + n);
      off += n;
      ws.send(JSON.stringify({
        business: { cmd: 'auw', aus: first ? 1 : 2, aue: 'raw' },
        data: { status: 1, data: Buffer.from(chunk).toString('base64'), data_type: 1, encoding: 'raw' },
      }));
      first = false;
      setTimeout(pump, 0);
    } else {
      ws.send(JSON.stringify({
        business: { cmd: 'auw', aus: 4, aue: 'raw' },
        data: { status: 2, data: '', data_type: 1, encoding: 'raw' },
      }));
    }
  };
  setTimeout(pump, 0);
};

ws.onmessage = (ev) => {
  let m;
  try { m = JSON.parse(ev.data); } catch { return; }
  if (m.code !== 0) {
    finish({ ok: false, code: m.code, message: m.message || '', sid: m.sid || null });
    return;
  }
  if (m.data && m.data.status === 2) {
    let xml = '';
    try { xml = Buffer.from(m.data.data, 'base64').toString('utf8'); } catch {}
    const score = xml.match(/total_score\s*=\s*"([^"]+)"/)?.[1] || xml.match(/<total_score>([^<]+)<\/total_score>/)?.[1] || null;
    const fluency = xml.match(/fluency_score\s*=\s*"([^"]+)"/)?.[1] || xml.match(/<fluency_score>([^<]+)<\/fluency_score>/)?.[1] || null;
    const accuracy = xml.match(/accuracy_score\s*=\s*"([^"]+)"/)?.[1] || xml.match(/<accuracy_score>([^<]+)<\/accuracy_score>/)?.[1] || null;
    writeFileSync(resolve(__dirname, '../results/xunfei-ise-real.xml'), xml);
    finish({ ok: true, score, fluency, accuracy, xmlBytes: xml.length });
  }
};
ws.onerror = () => finish({ ok: false, error: 'websocket-error' });
ws.onclose = () => { if (!settled) finish({ ok: false, error: 'closed-before-result' }); };
