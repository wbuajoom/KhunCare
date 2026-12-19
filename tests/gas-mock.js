// จำลองบริการของ Google Apps Script เพื่อทดสอบหลังบ้านด้วย Node (ไม่ต้องเชื่อมต่อ Google)
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function pad(n) { return String(n).padStart(2, '0'); }

function makeSheet(name) {
  const data = [];
  const sh = {
    name,
    data,
    getLastRow() { return data.length; },
    getLastColumn() { return data.reduce((m, r) => Math.max(m, r.length), 0); },
    getRange(row, col, nr = 1, nc = 1) {
      return {
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const r = data[row - 1 + i] || [];
            const o = [];
            for (let j = 0; j < nc; j++) o.push(r[col - 1 + j] === undefined ? '' : r[col - 1 + j]);
            out.push(o);
          }
          return out;
        },
        setValues(vals) {
          if (vals.length !== nr || vals.some(v => v.length !== nc)) throw new Error('setValues size mismatch');
          for (let i = 0; i < nr; i++) {
            while (data.length < row + i) data.push([]);
            for (let j = 0; j < nc; j++) data[row - 1 + i][col - 1 + j] = vals[i][j];
          }
        },
        setValue(v) { this.setValues([[v]]); }
      };
    },
    getDataRange() { return this.getRange(1, 1, Math.max(data.length, 1), Math.max(this.getLastColumn(), 1)); },
    appendRow(r) { data.push(r.slice()); },
    deleteRow(n) { data.splice(n - 1, 1); },
    setFrozenRows() {}
  };
  return sh;
}

function createContext(opts = {}) {
  const sheets = {};
  const cache = {};
  const files = {};
  const props = {};
  const tokens = opts.googleTokens || {};
  let now = opts.now || Date.parse('2026-12-18T09:00:00+07:00');

  const ss = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = makeSheet(n))
  };

  const ctx = {
    console,
    SpreadsheetApp: { openById: () => ss },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      formatDate(d, tz, fmt) {
        const t = new Date(d.getTime() + 7 * 3600000);
        const Y = t.getUTCFullYear(), M = pad(t.getUTCMonth() + 1), D = pad(t.getUTCDate());
        const h = pad(t.getUTCHours()), m = pad(t.getUTCMinutes()), s = pad(t.getUTCSeconds());
        if (fmt === 'yyyy-MM-dd') return `${Y}-${M}-${D}`;
        return `${Y}-${M}-${D}T${h}:${m}:${s}`;
      },
      base64Decode: s => Array.from(Buffer.from(s, 'base64')),
      base64Encode: b => Buffer.from(b).toString('base64'),
      newBlob: (bytes, type, name) => ({ bytes, type, name, getBytes: () => bytes, getContentType: () => type, getName: () => name })
    },
    CacheService: {
      getScriptCache: () => ({
        get: k => (cache[k] && cache[k].exp > now ? cache[k].v : null),
        put: (k, v, sec) => { cache[k] = { v: String(v), exp: now + sec * 1000 }; },
        remove: k => { delete cache[k]; }
      })
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    UrlFetchApp: {
      fetch(url) {
        const t = decodeURIComponent(url.split('id_token=')[1] || '');
        const info = tokens[t];
        const body = info ? Object.assign({ aud: opts.clientId, email_verified: 'true', exp: String(Math.floor(now / 1000) + 3600) }, info) : { error: 'invalid_token' };
        return { getContentText: () => JSON.stringify(body) };
      }
    },
    DriveApp: {
      createFolder: name => ({ getId: () => 'folder1', createFile: blob => { const id = 'file' + crypto.randomBytes(8).toString('hex'); files[id] = blob; return { getId: () => id }; } }),
      getFolderById() { return this.createFolder(); },
      getFileById: id => { if (!files[id]) throw new Error('no file'); return { getBlob: () => files[id] }; }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => ({ text: s }) }) },
    Session: { getActiveUser: () => ({ getEmail: () => opts.ownerEmail || '' }) },
    Logger: { log: m => { if (opts.verbose) console.log('[Logger]', m); } }
  };
  vm.createContext(ctx);
  const dir = path.join(__dirname, '..', 'gas');
  let src = fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  src = src.replace("const SPREADSHEET_ID = 'ใส่-ID-ของ-Google-Sheet';", "const SPREADSHEET_ID = 'test';")
    .replace(/const GOOGLE_CLIENT_ID = '[^']*';/, `const GOOGLE_CLIENT_ID = '${opts.clientId}';`);
  // ให้เวลาในระบบควบคุมได้จากชุดทดสอบ
  src = 'Date.now = () => __now();\n' + src;
  ctx.__now = () => now;
  vm.runInContext(src, ctx, { filename: 'gas-bundle.js' });
  return {
    ctx, sheets, files,
    call: body => JSON.parse(JSON.stringify(vm.runInContext('(b) => { DB_CACHE_ = {}; return handle(b); }', ctx)(body))),
    run: code => vm.runInContext(code, ctx),
    setNow: ms => { now = ms; },
    getNow: () => now
  };
}

module.exports = { createContext };
