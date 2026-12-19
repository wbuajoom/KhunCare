/* คุณแคร์ — โหมดทดลองในเบราว์เซอร์ (ส่วนจำลองบริการของ Google)
 * ไฟล์นี้ถูกรวมกับโค้ดใน gas/ โดย tools/build-demo.js ได้เป็น kc-demo.js
 * ข้อมูลทั้งหมดเก็บใน localStorage ของเครื่องนี้เท่านั้น ไม่ส่งไปที่ใด
 */
(function () {
  'use strict';
  var DB_KEY = 'kc_demo_db_v1', FILE_KEY = 'kc_demo_files_v1';
  var DOMAIN = 'demo.school';

  function sha256(str) {
    var bytes = Array.from(new TextEncoder().encode(str));
    var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (var s = 7; s >= 0; s--) bytes.push(s >= 4 ? 0 : (bitLen >>> (s * 8)) & 255);
    var w = new Array(64);
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var i = 0; i < bytes.length; i += 64) {
      for (var t = 0; t < 16; t++) w[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
      for (t = 16; t < 64; t++) {
        var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        var t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = [];
    H.forEach(function (x) { for (var k = 3; k >= 0; k--) { var v = (x >>> (k * 8)) & 255; out.push(v > 127 ? v - 256 : v); } });
    return out;
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function uuid() {
    var b = crypto.getRandomValues(new Uint8Array(16)), h = '';
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += '-'; }
    return h;
  }

  var store = { sheets: {}, props: {} };
  var files = {};
  try { store = JSON.parse(localStorage.getItem(DB_KEY)) || store; } catch (e) {}
  try { files = JSON.parse(localStorage.getItem(FILE_KEY)) || {}; } catch (e) {}
  var cache = {};

  function makeSheet(data) {
    return {
      getLastRow: function () { return data.length; },
      getLastColumn: function () { return data.reduce(function (m, r) { return Math.max(m, r.length); }, 0); },
      getRange: function (row, col, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        return {
          getValues: function () {
            var out = [];
            for (var i = 0; i < nr; i++) {
              var r = data[row - 1 + i] || [], o = [];
              for (var j = 0; j < nc; j++) o.push(r[col - 1 + j] === undefined || r[col - 1 + j] === null ? '' : r[col - 1 + j]);
              out.push(o);
            }
            return out;
          },
          setValues: function (vals) {
            for (var i = 0; i < nr; i++) {
              while (data.length < row + i) data.push([]);
              for (var j = 0; j < nc; j++) data[row - 1 + i][col - 1 + j] = vals[i][j];
            }
          },
          setValue: function (v) { this.setValues([[v]]); }
        };
      },
      getDataRange: function () { return this.getRange(1, 1, Math.max(data.length, 1), Math.max(this.getLastColumn(), 1)); },
      appendRow: function (r) { data.push(r.slice()); },
      deleteRow: function (n) { data.splice(n - 1, 1); },
      setFrozenRows: function () {}
    };
  }
  var ss = {
    getSheetByName: function (n) { return store.sheets[n] ? makeSheet(store.sheets[n]) : null; },
    insertSheet: function (n) { store.sheets[n] = []; return makeSheet(store.sheets[n]); }
  };

  // โทเค็นปุ่ม "ทดลองเป็น…" บนหน้าเข้าสู่ระบบ
  var GOOGLE = {
    gTeacher: { email: 'teacher@' + DOMAIN, name: 'ครูวิทย์ (ทดลอง)' },
    gTon: { email: 'ton@' + DOMAIN },
    gJay: { email: 'jay@' + DOMAIN },
    gBoss: { email: 'boss@' + DOMAIN },
    gMint: { email: 'mint@' + DOMAIN },
    gPrang: { email: 'prang@' + DOMAIN }
  };

  var G = {
    SpreadsheetApp: { openById: function () { return ss; } },
    Utilities: {
      getUuid: uuid,
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: function (alg, s) { return sha256(String(s)); },
      formatDate: function (d, tz, fmt) {
        var t = new Date(d.getTime() + 7 * 3600000);
        var Y = t.getUTCFullYear(), M = pad(t.getUTCMonth() + 1), D = pad(t.getUTCDate());
        if (fmt === 'yyyy-MM-dd') return Y + '-' + M + '-' + D;
        return Y + '-' + M + '-' + D + 'T' + pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes()) + ':' + pad(t.getUTCSeconds());
      },
      // เก็บไฟล์เป็น base64 ตรงๆ ไม่ต้องแปลงเป็นไบต์
      base64Decode: function (s) { return { b64: s, length: Math.floor(s.length * 3 / 4) }; },
      base64Encode: function (b) { return b.b64; },
      newBlob: function (bytes, type, name) { return { b64: bytes.b64, type: type, name: name }; }
    },
    CacheService: {
      getScriptCache: function () {
        return {
          get: function (k) { return cache[k] && cache[k].exp > Date.now() ? cache[k].v : null; },
          put: function (k, v, sec) { cache[k] = { v: String(v), exp: Date.now() + sec * 1000 }; },
          remove: function (k) { delete cache[k]; }
        };
      }
    },
    LockService: { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } },
    UrlFetchApp: {
      fetch: function (url) {
        var t = decodeURIComponent(url.split('id_token=')[1] || '');
        var info = GOOGLE[t];
        var body = info ? Object.assign({ aud: 'demo', email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 3600) }, info) : { error: 'invalid_token' };
        return { getContentText: function () { return JSON.stringify(body); } };
      }
    },
    DriveApp: {
      createFolder: function () {
        return {
          getId: function () { return 'demo-folder'; },
          createFile: function (blob) { var id = 'f' + uuid().replace(/-/g, '').slice(0, 16); files[id] = blob; return { getId: function () { return id; } }; }
        };
      },
      getFolderById: function () { return this.createFolder(); },
      getFileById: function (id) {
        var f = files[id];
        if (!f) throw new Error('no file');
        return { getBlob: function () { return { getName: function () { return f.name; }, getContentType: function () { return f.type; }, getBytes: function () { return f; } }; } };
      }
    },
    PropertiesService: {
      getScriptProperties: function () {
        return { getProperty: function (k) { return store.props[k] || null; }, setProperty: function (k, v) { store.props[k] = v; } };
      }
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (s) { return { setMimeType: function () { return s; } }; } },
    Session: { getActiveUser: function () { return { getEmail: function () { return 'teacher@' + DOMAIN; } }; } },
    Logger: { log: function (m) { console.warn('[KhunCare demo]', m); } }
  };

  function save() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(store)); }
    catch (e) { console.warn('KhunCare demo: บันทึกข้อมูลทดลองไม่สำเร็จ', e); }
    try { localStorage.setItem(FILE_KEY, JSON.stringify(files)); }
    catch (e) {
      // พื้นที่ในเบราว์เซอร์เต็ม: ไฟล์ของรอบนี้ยังเปิดได้จนกว่าจะปิดหน้า
      console.warn('KhunCare demo: พื้นที่เก็บไฟล์ทดลองเต็ม', e);
    }
  }

  var gas = __GAS_BUNDLE__(G, DOMAIN);

  if (!store.sheets.Settings) { gas.seed(); save(); }

  window.KC_DEMO = function (body) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var res;
        try { res = JSON.parse(JSON.stringify(gas.handle(JSON.parse(JSON.stringify(body))))); }
        catch (e) { res = { ok: false, error: e.userMessage || String(e.message || e) }; }
        save();
        resolve(res);
      }, 120);
    });
  };
  window.KC_DEMO.reset = function () {
    localStorage.removeItem(DB_KEY); localStorage.removeItem(FILE_KEY);
    localStorage.removeItem('kc_token'); localStorage.removeItem('kc_user');
  };
})();
