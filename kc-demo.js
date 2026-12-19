/* ไฟล์นี้สร้างอัตโนมัติด้วย node tools/build-demo.js อย่าแก้ไขตรงนี้ */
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

  var gas = (function (G, DOMAIN) {
var SpreadsheetApp = G.SpreadsheetApp;
var Utilities = G.Utilities;
var CacheService = G.CacheService;
var LockService = G.LockService;
var UrlFetchApp = G.UrlFetchApp;
var DriveApp = G.DriveApp;
var PropertiesService = G.PropertiesService;
var ContentService = G.ContentService;
var Session = G.Session;
var Logger = G.Logger;
// ── gas/Auth.gs
// Auth.gs — การเข้าระบบ 4 แบบ
//  1. ครูที่ปรึกษา : Google (อีเมลต้องอยู่ในชีต Members และ active ไม่เป็น FALSE)
//  2. นักเรียน     : Google ด้วยอีเมลโรงเรียน (ต้องตรงกับคอลัมน์ email ในชีต Students)
//  3. ผู้ปกครอง    : เลขประจำตัวนักเรียน + รหัสผู้ปกครอง 6 หลัก (ไม่ต้องมีอีเมล)
//  4. ครูผู้สอน    : ลิงก์ส่วนตัวของแต่ละวิชา ไม่มี session (ดู Subject.gs)
// ทุกแบบได้ session token ของระบบเอง ในชีต Sessions เก็บเฉพาะค่า hash

const AUTH_DAY = 86400000;
const AUTH_LIFE = {              // [อายุสูงสุด, ไม่ได้ใช้นานเกิน] หน่วยวัน
  teacher: [30, 7],
  student: [60, 21],
  parent: [90, 30],
  parentShort: [1, 1]
};
const AUTH_CACHE_SEC = 300;
const AUTH_PARENT_MAX_FAIL = 5;          // ใส่รหัสผิดได้กี่ครั้งต่อเลขประจำตัวใน 15 นาที

// ─── Google (ครูที่ปรึกษา / นักเรียน) ─────────────────────────
function authGoogleLogin(body) {
  const info = auth_googleInfo_(body && body.idToken);
  if (!info) return { ok: false, error: 'เข้าสู่ระบบ Google ไม่สำเร็จ หรือหมดเวลา กรุณาลองใหม่' };
  const email = String(info.email).toLowerCase();

  const member = auth_member_(email);
  if (member) return auth_issue_('teacher', email, body, AUTH_LIFE.teacher, { name: member.name, email: email });

  const domain = email.split('@')[1] || '';
  if (SCHOOL_EMAIL_DOMAINS.indexOf(domain) < 0) {
    return { ok: false, error: 'กรุณาใช้อีเมลของโรงเรียน (@' + SCHOOL_EMAIL_DOMAINS[0] + ')' };
  }
  const st = db_where('Students', function (s) { return String(s.email).toLowerCase() === email; })[0];
  if (!st) return { ok: false, error: 'ยังไม่พบอีเมลนี้ในรายชื่อห้อง กรุณาแจ้งครูที่ปรึกษา' };
  if (String(st.status) === 'moved') return { ok: false, error: 'บัญชีนี้ไม่ได้อยู่ในห้องนี้แล้ว' };
  return auth_issue_('student', String(st.studentId), body, AUTH_LIFE.student,
    { name: kc_studentName(st), studentId: String(st.studentId), nickname: st.nickname || '', isRep: kc_canRecord(st), positions: kc_positions(st) });
}

function auth_googleInfo_(idToken) {
  if (!idToken) return null;
  try {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
      { muteHttpExceptions: true });
    const info = JSON.parse(res.getContentText());
    if (info.error || info.error_description || !info.email) return null;
    if (info.aud !== GOOGLE_CLIENT_ID) return null;
    if (String(info.email_verified) !== 'true') return null;
    if (info.exp && Number(info.exp) * 1000 < kc_now()) return null;
    return info;
  } catch (err) {
    Logger.log('auth_googleInfo_ ' + err.message);
    return null;
  }
}

function auth_member_(email) {
  const m = db_find('Members', 'email', String(email).toLowerCase());
  if (!m || String(m.active).toLowerCase() === 'false') return null;
  return m;
}

// ─── ผู้ปกครอง ─────────────────────────────────────────────
function authParentLogin(body) {
  const studentId = String((body && body.studentId) || '').replace(/\D/g, '');
  const code = String((body && body.code) || '').replace(/\D/g, '');
  if (!studentId || code.length !== 6) return { ok: false, error: 'กรุณากรอกเลขประจำตัวนักเรียนและรหัส 6 หลัก' };

  const cache = CacheService.getScriptCache();
  const failKey = 'pf:' + studentId;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= AUTH_PARENT_MAX_FAIL) return { ok: false, error: 'ใส่รหัสผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่' };

  const access = db_find('ParentAccess', 'studentId', studentId);
  const st = db_find('Students', 'studentId', studentId);
  const good = access && !access.revokedAt && st && String(st.status) !== 'moved' &&
    access.codeHash === kc_hash(studentId + ':' + code);
  if (!good) {
    cache.put(failKey, String(fails + 1), 900);
    return { ok: false, error: 'เลขประจำตัวหรือรหัสผู้ปกครองไม่ถูกต้อง' };
  }
  cache.remove(failKey);
  db_lock(function () {
    db_update('ParentAccess', 'studentId', studentId,
      { lastLoginAt: kc_iso(), loginCount: Number(access.loginCount || 0) + 1 });
  });
  const life = body.remember ? AUTH_LIFE.parent : AUTH_LIFE.parentShort;
  return auth_issue_('parent', studentId, body, life, { name: 'ผู้ปกครองของ ' + (st.nickname || st.firstName), studentId: studentId });
}

// ออกรหัสผู้ปกครองใหม่ (ครูที่ปรึกษาเรียก) — รหัสเดิมและเครื่องที่เข้าด้วยรหัสเดิมใช้ไม่ได้ทันที
function authIssueParentCode(studentId) {
  studentId = String(studentId);
  if (!db_find('Students', 'studentId', studentId)) fail('ไม่พบนักเรียน');
  let code = '';
  const bytes = Utilities.getUuid().replace(/\D/g, '') + String(Math.random()).slice(2);
  for (let i = 0; code.length < 6 && i < bytes.length; i++) code += bytes[i];
  while (code.length < 6) code += String(Math.floor(Math.random() * 10));
  const row = { studentId: studentId, codeHash: kc_hash(studentId + ':' + code), issuedAt: kc_iso(), revokedAt: '', lastLoginAt: '', loginCount: 0 };
  db_lock(function () {
    if (db_find('ParentAccess', 'studentId', studentId)) db_update('ParentAccess', 'studentId', studentId, row);
    else db_insert('ParentAccess', row);
    auth_revokeWhere_(function (s) { return s.role === 'parent' && String(s.subject) === studentId; });
  });
  return code;
}

// ─── session ────────────────────────────────────────────────
function auth_issue_(role, subject, body, life, user) {
  const token = kc_token('kc_');
  const now = kc_now();
  db_lock(function () {
    db_insert('Sessions', {
      sessionHash: kc_hash(token), role: role, subject: subject,
      device: String((body && body.device) || '').slice(0, 120),
      createdAt: now, lastUsedAt: now, expiresAt: now + life[0] * AUTH_DAY, revokedAt: ''
    });
  });
  return { ok: true, token: token, user: publicUser(Object.assign({ role: role }, user)) };
}

function authVerify(token) {
  token = String(token || '');
  if (token.indexOf('kc_') !== 0 || token.length > 100) return null;
  const hash = kc_hash(token);
  const cache = CacheService.getScriptCache();
  const hit = cache.get('s:' + hash);
  if (hit) {
    try { const c = JSON.parse(hit); if (c.exp > kc_now()) return c.user; } catch (e) {}
  }
  const s = db_find('Sessions', 'sessionHash', hash);
  if (!s || s.revokedAt) return null;
  const now = kc_now();
  const life = AUTH_LIFE[s.role] || AUTH_LIFE.teacher;
  const idleDays = s.role === 'parent' && Number(s.expiresAt) - Number(s.createdAt) <= AUTH_DAY ? 1 : life[1];
  if (!(Number(s.expiresAt) > now)) return null;
  if (!(Number(s.lastUsedAt) + idleDays * AUTH_DAY > now)) return null;

  const user = auth_resolve_(s);
  if (!user) return null;
  if (now - Number(s.lastUsedAt) > 3600000) {
    db_lock(function () { db_update('Sessions', 'sessionHash', hash, { lastUsedAt: now }); });
  }
  cache.put('s:' + hash, JSON.stringify({ user: user, exp: Math.min(Number(s.expiresAt), now + AUTH_CACHE_SEC * 1000) }), AUTH_CACHE_SEC);
  return user;
}

function auth_resolve_(s) {
  const subject = String(s.subject);
  if (s.role === 'teacher') {
    const m = auth_member_(subject);
    return m ? { role: 'teacher', email: subject, name: m.name || subject } : null;
  }
  const st = db_find('Students', 'studentId', subject);
  if (!st || String(st.status) === 'moved') return null;
  if (s.role === 'student') {
    return { role: 'student', studentId: subject, name: kc_studentName(st), nickname: st.nickname, isRep: kc_canRecord(st), positions: kc_positions(st) };
  }
  if (s.role === 'parent') {
    const a = db_find('ParentAccess', 'studentId', subject);
    if (!a || a.revokedAt) return null;
    return { role: 'parent', studentId: subject, name: 'ผู้ปกครองของ ' + (st.nickname || st.firstName) };
  }
  return null;
}

function authLogout(token) {
  const hash = kc_hash(String(token || ''));
  db_lock(function () { db_update('Sessions', 'sessionHash', hash, { revokedAt: kc_now() }); });
  CacheService.getScriptCache().remove('s:' + hash);
  return { ok: true };
}

function auth_revokeWhere_(fn) {
  const cache = CacheService.getScriptCache();
  db_all('Sessions').filter(function (s) { return !s.revokedAt && fn(s); }).forEach(function (s) {
    db_update('Sessions', 'sessionHash', s.sessionHash, { revokedAt: kc_now() });
    cache.remove('s:' + s.sessionHash);
  });
}

// ── gas/Code.gs
// คุณแคร์ — หลังบ้าน (Google Apps Script + Google Sheets)
// ระบบดูแลห้องเรียนสำหรับครูที่ปรึกษา 1 ห้อง: นักเรียน ผู้ปกครอง ตารางเรียน สมุดการบ้าน ลิงก์ครูผู้สอน
//
// วิธีติดตั้งอยู่ใน README.md ของ repo
// ค่าที่ต้องตั้งก่อน Deploy มี 3 ค่าด้านล่างนี้

const SPREADSHEET_ID = 'demo';           // จาก URL ของชีต .../d/<ID>/edit
const GOOGLE_CLIENT_ID = 'demo';
const SCHOOL_EMAIL_DOMAINS = [DOMAIN];             // อีเมลนักเรียนที่ยอมให้เข้าระบบด้วย Google

const KC_VERSION = '1.0.0';

// ─── ทางเข้า ───────────────────────────────────────────────
function doGet() {
  return respond({ ok: true, app: 'khuncare', version: KC_VERSION });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return respond({ ok: false, error: 'รูปแบบคำขอไม่ถูกต้อง' });
  }
  return respond(handle(body));
}

// แยกออกมาเพื่อให้ชุดทดสอบเรียกได้โดยไม่ต้องผ่าน HTTP
function handle(body) {
  const action = String((body && body.action) || '');
  try {
    // ไม่ต้องมี session
    if (action === 'ping') return { ok: true, version: KC_VERSION };
    if (action === 'login') return authGoogleLogin(body);
    if (action === 'parentLogin') return authParentLogin(body);
    if (SUBJECT_ACTIONS.indexOf(action) >= 0) return subjectApi(action, body);

    const user = authVerify(body.token);
    if (!user) return { ok: false, error: 'Unauthorized' };
    if (action === 'logout') return authLogout(body.token);
    if (action === 'me') return { ok: true, user: publicUser(user) };

    if (user.role === 'teacher' && TEACHER_ACTIONS.indexOf(action) >= 0) return teacherApi(action, body, user);
    if (user.role === 'student' && STUDENT_ACTIONS.indexOf(action) >= 0) return studentApi(action, body, user);
    if (user.role === 'parent' && PARENT_ACTIONS.indexOf(action) >= 0) return parentApi(action, body, user);
    return { ok: false, error: 'ไม่มีสิทธิ์ทำรายการนี้' };
  } catch (err) {
    if (err && err.userMessage) return { ok: false, error: err.userMessage };
    Logger.log('handle ' + action + ' error: ' + (err && err.stack || err));
    return { ok: false, error: 'เกิดข้อผิดพลาดที่หลังบ้าน กรุณาลองใหม่' };
  }
}

function respond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function publicUser(u) {
  return { role: u.role, name: u.name, email: u.email || '', studentId: u.studentId || '', nickname: u.nickname || '', isRep: !!u.isRep, positions: u.positions || [] };
}

// ข้อผิดพลาดที่แสดงให้ผู้ใช้เห็นได้
function fail(msg) {
  const e = new Error(msg);
  e.userMessage = msg;
  throw e;
}

// ─── ติดตั้งครั้งแรก: เลือกฟังก์ชันนี้แล้วกด Run หนึ่งครั้ง ──────────
// สร้างชีตทุกแผ่นพร้อมหัวคอลัมน์ ใส่คาบเรียนตั้งต้น และเพิ่มอีเมลของคนที่กด Run เป็นครูที่ปรึกษา
function setup() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(DB_SCHEMA).forEach(function (name) { db_sheet_(ss, name); });
  if (db_all('Periods').length === 0) {
    [[0, '08:00', '08:20', 'โฮมรูม'], [1, '08:30', '09:20', ''], [2, '09:20', '10:10', ''], [3, '10:10', '11:00', ''],
     [4, '11:00', '11:50', ''], [5, '12:40', '13:30', ''], [6, '13:30', '14:20', ''], [7, '14:20', '15:10', '']]
      .forEach(function (p) { db_insert('Periods', { period: p[0], start: p[1], end: p[2], label: p[3] }); });
  }
  if (db_all('Settings').length === 0) {
    db_insert('Settings', { key: 'className', value: 'ม.4/2' });
    db_insert('Settings', { key: 'term', value: '2/2569' });
    db_insert('Settings', { key: 'schoolName', value: '' });
  }
  const me = Session.getActiveUser().getEmail();
  if (me && !db_find('Members', 'email', me.toLowerCase())) {
    db_insert('Members', { email: me.toLowerCase(), name: 'ครูที่ปรึกษา', active: true });
  }
  kc_storageFolder_();   // ขอสิทธิ์ Google Drive สำหรับเก็บรูปหลักฐาน
  Logger.log('ติดตั้งเสร็จแล้ว เพิ่มอีเมลครูที่ปรึกษา: ' + (me || '(อ่านอีเมลไม่ได้ ให้เพิ่มเองในชีต Members)'));
}

// ── gas/Db.gs
// Db.gs — ชั้นข้อมูลบน Google Sheets (1 ชีต = 1 ตาราง แถวแรกเป็นหัวคอลัมน์)
// ข้อมูลของห้องเดียวมีไม่กี่ร้อยแถว จึงอ่านทั้งชีตแล้วกรองในหน่วยความจำ

const DB_SCHEMA = {
  Settings:     ['key', 'value'],
  Members:      ['email', 'name', 'active'],
  Students:     ['studentId', 'no', 'prefix', 'firstName', 'lastName', 'nickname', 'email', 'phone', 'birthDate',
                 'bloodGroup', 'health', 'address', 'travel', 'isRep', 'position', 'status', 'note'],
  Parents:      ['parentId', 'studentId', 'name', 'relation', 'phone', 'lineId', 'note', 'isPrimary'],
  ParentAccess: ['studentId', 'codeHash', 'issuedAt', 'revokedAt', 'lastLoginAt', 'loginCount'],
  Subjects:     ['subjectId', 'code', 'name', 'teacherName', 'room', 'color', 'linkToken', 'linkIssuedAt',
                 'linkSentAt', 'linkOpenedAt', 'linkOpenCount', 'active'],
  Periods:      ['period', 'start', 'end', 'label'],
  Timetable:    ['term', 'day', 'period', 'subjectId', 'room'],
  Homework:     ['hwId', 'term', 'subjectId', 'date', 'period', 'title', 'detail', 'dueDate', 'createdBy',
                 'createdByName', 'createdAt', 'status', 'confirmedAt', 'photoIds', 'noHomework'],
  Submissions:  ['subId', 'hwId', 'studentId', 'method', 'note', 'fileIds', 'submittedAt', 'status',
                 'reviewedAt', 'reviewNote'],
  Signoffs:     ['hwId', 'signerName', 'signedAt', 'signatureFileId'],
  MoneyItems:   ['itemId', 'name', 'amount', 'kind', 'dest', 'allowPartial', 'audience', 'studentIds', 'note', 'active', 'createdAt'],
  Rounds:       ['roundId', 'date', 'status', 'items', 'openedAt', 'closedAt', 'depositAmount', 'depositDate', 'depositSlip',
                 'depositNote', 'closedBy', 'reviewedAt', 'reviewNote'],
  Payments:     ['payId', 'roundId', 'itemId', 'studentId', 'amount', 'paidAt', 'recordedBy'],
  DutyDefs:     ['dutyId', 'title', 'position', 'freq', 'days', 'dueDate', 'dueTime', 'kind', 'note', 'active', 'createdAt'],
  DutyReports:  ['reportId', 'dutyId', 'date', 'studentId', 'studentName', 'value', 'note', 'photoIds', 'reportedAt'],
  Sessions:     ['sessionHash', 'role', 'subject', 'device', 'createdAt', 'lastUsedAt', 'expiresAt', 'revokedAt']
};

let DB_CACHE_ = {};          // แคชภายใน 1 คำขอ (ล้างทุกครั้งที่เขียน)
let DB_SS_ = null;

function db_ss_() {
  if (!DB_SS_) DB_SS_ = SpreadsheetApp.openById(SPREADSHEET_ID);
  return DB_SS_;
}

function db_sheet_(ss, name) {
  const headers = DB_SCHEMA[name];
  if (!headers) throw new Error('ไม่รู้จักตาราง ' + name);
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    return sh;
  }
  // เติมคอลัมน์ที่ขาด (เมื่ออัปเดตรุ่นแล้วมีคอลัมน์ใหม่)
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const have = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = headers.filter(function (h) { return have.indexOf(h) < 0; });
  if (missing.length) sh.getRange(1, have.filter(String).length + 1, 1, missing.length).setValues([missing]);
  return sh;
}

function db_table_(name) {
  if (DB_CACHE_[name]) return DB_CACHE_[name];
  const sh = db_sheet_(db_ss_(), name);
  const values = sh.getDataRange().getValues();
  const headers = (values[0] || []).map(String);
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (r.every(function (v) { return v === '' || v === null; })) continue;
    const o = { _row: i + 1 };
    headers.forEach(function (h, j) { if (h) o[h] = db_norm_(r[j]); });
    rows.push(o);
  }
  DB_CACHE_[name] = { sh: sh, headers: headers, rows: rows };
  return DB_CACHE_[name];
}

function db_norm_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Bangkok', "yyyy-MM-dd'T'HH:mm:ss");
  return v;
}

// คืนสำเนาของทุกแถว (ไม่มี _row)
function db_all(name) {
  return db_table_(name).rows.map(db_strip_);
}

function db_where(name, fn) {
  return db_table_(name).rows.filter(fn).map(db_strip_);
}

function db_find(name, field, value) {
  const want = String(value);
  const r = db_table_(name).rows.find(function (x) { return String(x[field]) === want; });
  return r ? db_strip_(r) : null;
}

function db_strip_(r) {
  const o = {};
  Object.keys(r).forEach(function (k) { if (k !== '_row') o[k] = r[k]; });
  return o;
}

function db_cell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'boolean' || typeof v === 'number') return v;
  v = String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;     // กันสูตรถูกฝังผ่านข้อความที่ผู้ใช้กรอก
}

function db_insert(name, obj) {
  const t = db_table_(name);
  const row = t.headers.map(function (h) { return db_cell_(obj[h]); });
  t.sh.appendRow(row);
  DB_CACHE_ = {};
  return obj;
}

function db_insertMany(name, list) {
  if (!list.length) return;
  const t = db_table_(name);
  const rows = list.map(function (obj) { return t.headers.map(function (h) { return db_cell_(obj[h]); }); });
  t.sh.getRange(t.sh.getLastRow() + 1, 1, rows.length, t.headers.length).setValues(rows);
  DB_CACHE_ = {};
}

// อัปเดตแถวแรกที่ field = value ; คืนแถวหลังอัปเดตหรือ null
function db_update(name, field, value, patch) {
  const t = db_table_(name);
  const want = String(value);
  const r = t.rows.find(function (x) { return String(x[field]) === want; });
  if (!r) return null;
  const merged = Object.assign({}, db_strip_(r), patch);
  const row = t.headers.map(function (h) { return db_cell_(merged[h]); });
  t.sh.getRange(r._row, 1, 1, t.headers.length).setValues([row]);
  DB_CACHE_ = {};
  return merged;
}

// ลบทุกแถวที่ fn คืน true (ลบจากล่างขึ้นบนเพื่อไม่ให้เลขแถวเลื่อน)
function db_delete(name, fn) {
  const t = db_table_(name);
  const rows = t.rows.filter(fn).map(function (r) { return r._row; }).sort(function (a, b) { return b - a; });
  rows.forEach(function (n) { t.sh.deleteRow(n); });
  DB_CACHE_ = {};
  return rows.length;
}

function db_lock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  DB_CACHE_ = {};          // อ่านข้อมูลใหม่หลังได้ล็อก กันข้อมูลค้างจากก่อนรอคิว
  try { return fn(); } finally { lock.releaseLock(); }
}

// ─── ตัวช่วยทั่วไป ─────────────────────────────────────────
function kc_id(prefix) { return prefix + '_' + Utilities.getUuid().replace(/-/g, '').substring(0, 12); }
function kc_now() { return Date.now(); }
function kc_iso(ms) { return Utilities.formatDate(new Date(ms === undefined ? kc_now() : ms), 'Asia/Bangkok', "yyyy-MM-dd'T'HH:mm:ss"); }
function kc_today() { return Utilities.formatDate(new Date(kc_now()), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function kc_true(v) { return v === true || String(v).toLowerCase() === 'true'; }
function kc_hash(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + ((b < 0 ? b + 256 : b)).toString(16)).slice(-2); }).join('');
}
function kc_token(prefix) {
  return prefix + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').substring(0, 16);
}
// ตรวจข้อความที่ผู้ใช้กรอก: ตัดช่องว่าง จำกัดความยาว
function kc_txt(v, max, label, required) {
  v = String(v == null ? '' : v).trim();
  if (required && !v) fail('กรุณากรอก' + label);
  if (v.length > max) fail(label + 'ยาวเกิน ' + max + ' ตัวอักษร');
  return v;
}
function kc_date(v, label, required) {
  v = String(v || '').trim();
  if (!v && !required) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v))) fail(label + 'ไม่ถูกต้อง');
  return v;
}
function kc_setting(key, fallback) {
  const r = db_find('Settings', 'key', key);
  return r && r.value !== '' ? String(r.value) : (fallback || '');
}
function kc_studentName(s) {
  return ((s.prefix ? s.prefix + ' ' : '') + (s.firstName || '') + ' ' + (s.lastName || '')).replace(/\s+/g, ' ').trim();
}


// ─── ตำแหน่งผู้รับผิดชอบในห้อง ───────────────────────────────
// recorder = true หมายถึงมีสิทธิ์บันทึกการบ้านจากคาบ (รอครูยืนยัน)
// ตำแหน่งอื่นเป็นข้อมูลหน้าที่ในห้อง ครูกำหนดสิทธิ์บันทึกการบ้านเพิ่มรายคนได้
const KC_POSITIONS = {
  head: { label: 'หัวหน้าห้อง', recorder: true },
  deputy: { label: 'รองหัวหน้าห้อง', recorder: true },
  secretary: { label: 'เลขานุการ', recorder: true },
  academic: { label: 'ฝ่ายวิชาการ', recorder: true },
  treasurer: { label: 'เหรัญญิก', recorder: false },
  activity: { label: 'ฝ่ายกิจกรรม', recorder: false },
  discipline: { label: 'สารวัตรนักเรียน', recorder: false },
  work: { label: 'ฝ่ายการงาน', recorder: false }
};
function kc_positions(st) {
  return String((st && st.position) || '').split(',').map(function (x) { return x.trim(); })
    .filter(function (k) { return KC_POSITIONS[k]; });
}
function kc_canRecord(st) {
  return kc_true(st.isRep) || kc_positions(st).some(function (k) { return KC_POSITIONS[k].recorder; });
}

// ── gas/Duties.gs
// Duties.gs — งานประจำตำแหน่ง: ครูกำหนดงานให้แต่ละตำแหน่ง นักเรียนที่ถือตำแหน่งนั้นรายงานผล

const DUTY_KINDS = ['check', 'number', 'text', 'photo'];

function d_dow_(date) {           // 1 = จันทร์ ... 7 = อาทิตย์
  const n = new Date(date + 'T00:00:00Z').getUTCDay();
  return n === 0 ? 7 : n;
}
function d_addDays_(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().substring(0, 10);
}
function d_out_(d) {
  return Object.assign({}, d, { days: String(d.days || '').split(',').filter(String).map(Number), active: d.active === '' ? true : kc_true(d.active) });
}
function d_isDue_(d, date) {
  if (d.freq === 'once') return d.dueDate === date;
  return d.days.indexOf(d_dow_(date)) >= 0;
}

function d_save_(x) {
  const pos = String(x.position || '');
  if (!KC_POSITIONS[pos]) fail('กรุณาเลือกตำแหน่ง');
  const freq = ['daily', 'weekly', 'once'].indexOf(x.freq) >= 0 ? x.freq : 'weekly';
  const kind = DUTY_KINDS.indexOf(x.kind) >= 0 ? x.kind : 'check';
  const days = (x.days || []).map(Number).filter(function (n) { return n >= 1 && n <= 7; });
  if (freq !== 'once' && !days.length) fail('กรุณาเลือกวันที่ต้องรายงาน');
  const rec = { title: kc_txt(x.title, 80, 'ชื่องาน', true), position: pos, freq: freq, days: days.join(','),
    dueDate: freq === 'once' ? kc_date(x.dueDate, 'วันที่กำหนด', true) : '', dueTime: /^\d{2}:\d{2}$/.test(x.dueTime || '') ? x.dueTime : '',
    kind: kind, note: kc_txt(x.note, 300, 'รายละเอียด', false), active: x.active === false ? false : true };
  return db_lock(function () {
    if (x.dutyId) {
      const r = db_update('DutyDefs', 'dutyId', x.dutyId, rec);
      if (!r) fail('ไม่พบงานนี้');
      return d_out_(r);
    }
    return d_out_(db_insert('DutyDefs', Object.assign({ dutyId: kc_id('du'), createdAt: kc_iso() }, rec)));
  });
}

function d_delete_(dutyId) {
  return db_lock(function () {
    const n = db_delete('DutyDefs', function (d) { return d.dutyId === dutyId; });
    db_delete('DutyReports', function (r) { return r.dutyId === dutyId; });
    return { ok: true, deleted: n };
  });
}

function d_holders_(pos) {
  return db_all('Students').filter(function (s) { return kc_positions(s).indexOf(pos) >= 0 && String(s.status || 'active') !== 'left'; })
    .map(function (s) { return { studentId: String(s.studentId), nickname: s.nickname, name: kc_studentName(s) }; });
}

// มุมมองครู: งานทั้งหมด + รายงานในสัปดาห์ที่เลือก (from = วันจันทร์)
function d_teacherList_(body) {
  let from = kc_date(body.from || '', 'วันที่', false) || kc_today();
  from = d_addDays_(from, 1 - d_dow_(from));
  const to = d_addDays_(from, 6);
  const defs = db_all('DutyDefs').map(d_out_);
  const reps = db_all('DutyReports').filter(function (r) { return r.date >= from && r.date <= to; }).map(d_repOut_);
  return { ok: true, from: from, to: to, today: kc_today(), defs: defs.map(function (d) {
    return Object.assign({}, d, { holders: d_holders_(d.position),
      expected: [0, 1, 2, 3, 4, 5, 6].map(function (i) { return d_addDays_(from, i); }).filter(function (x) { return x >= String(d.createdAt).slice(0, 10) && d_isDue_(d, x); }) });
  }), reports: reps };
}
function d_repOut_(r) {
  return Object.assign({}, r, { studentId: String(r.studentId), photoIds: String(r.photoIds || '').split(',').filter(String) });
}

// มุมมองนักเรียน: งานของตำแหน่งที่ฉันถือ
function d_studentList_(user) {
  const mine = user.positions || [];
  const today = kc_today();
  const defs = db_all('DutyDefs').map(d_out_).filter(function (d) { return d.active && mine.indexOf(d.position) >= 0; });
  const reps = db_all('DutyReports').filter(function (r) { return String(r.studentId) === String(user.studentId) || mine.length; })
    .filter(function (r) { return defs.some(function (d) { return d.dutyId === r.dutyId; }); }).map(d_repOut_);
  return { ok: true, today: today, duties: defs.map(function (d) {
    const own = reps.filter(function (r) { return r.dutyId === d.dutyId; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    return Object.assign({}, d, { dueToday: d_isDue_(d, today), reportToday: own.filter(function (r) { return r.date === today; })[0] || null,
      recent: own.slice(0, 5), positionLabel: KC_POSITIONS[d.position].label });
  }) };
}

function d_report_(user, body) {
  const d = db_find('DutyDefs', 'dutyId', body.dutyId);
  if (!d || (d.active !== '' && !kc_true(d.active))) fail('ไม่พบงานนี้');
  if ((user.positions || []).indexOf(d.position) < 0) fail('งานนี้เป็นของตำแหน่ง ' + KC_POSITIONS[d.position].label);
  const today = kc_today();
  const date = kc_date(body.date || today, 'วันที่', true);
  if (date > today || date < d_addDays_(today, -2)) fail('รายงานย้อนหลังได้ไม่เกิน 2 วัน');
  let value = '';
  if (d.kind === 'check') value = body.value === 'notdone' ? 'notdone' : 'done';
  if (d.kind === 'number') {
    const n = Number(body.value);
    if (body.value === '' || body.value === null || !isFinite(n) || n < 0 || n > 100000) fail('กรุณากรอกตัวเลขให้ถูกต้อง');
    value = String(n);
  }
  const note = kc_txt(body.note, 500, 'รายละเอียด', d.kind === 'text');
  const photos = hw_saveFiles_(body.photos, 'duty');
  return db_lock(function () {
    const old = db_where('DutyReports', function (r) { return r.dutyId === d.dutyId && r.date === date; })[0];
    const kept = old ? String(old.photoIds || '').split(',').filter(String) : [];
    if (d.kind === 'photo' && !photos.length && !kept.length) fail('กรุณาแนบรูปอย่างน้อย 1 รูป');
    const s = db_find('Students', 'studentId', user.studentId);
    const rec = { dutyId: d.dutyId, date: date, studentId: String(user.studentId), studentName: s ? (s.nickname || kc_studentName(s)) : '',
      value: value, note: note, photoIds: kept.concat(photos).slice(0, 4).join(','), reportedAt: kc_iso() };
    if (old) return d_repOut_(db_update('DutyReports', 'reportId', old.reportId, rec));
    return d_repOut_(db_insert('DutyReports', Object.assign({ reportId: kc_id('dr') }, rec)));
  });
}

// ── gas/Homework.gs
// Homework.gs — สมุดการบ้าน: ใช้ร่วมกันระหว่างครูที่ปรึกษา นักเรียน หัวหน้าห้อง ผู้ปกครอง และครูผู้สอน
//
// สถานะการบ้าน (Homework.status)
//   pending   = หัวหน้าห้องบันทึกแล้ว รอครูผู้สอนยืนยัน (นักเรียนเห็นพร้อมป้าย "รอครูยืนยัน")
//   confirmed = ครูผู้สอนหรือครูที่ปรึกษายืนยันแล้ว
//   rejected  = ครูผู้สอนแจ้งว่าไม่ใช่การบ้าน (นักเรียนไม่เห็น)
// สถานะการส่ง (Submissions.status)
//   submitted = นักเรียนส่งหลักฐานแล้ว รอครูตรวจ
//   confirmed = ครูยืนยันการส่ง
//   returned  = ครูส่งกลับให้แก้ (นักเรียนส่งใหม่ได้)

const HW_MAX_FILES = 4;
const HW_MAX_FILE_BYTES = 5 * 1024 * 1024;
const HW_FOLDER_NAME = 'KhunCare-หลักฐานการบ้าน';

function kc_term(body) {
  const t = String((body && body.term) || '').trim();
  return /^\d\/\d{4}$/.test(t) ? t : kc_setting('term', '2/2569');
}

function hw_subjects_() {
  const map = {};
  db_all('Subjects').forEach(function (s) { map[s.subjectId] = s; });
  return map;
}

function hw_public_(h, subjects) {
  const s = subjects[h.subjectId] || {};
  return {
    hwId: h.hwId, subjectId: h.subjectId, subjectCode: s.code || '', subjectName: s.name || '', teacherName: s.teacherName || '',
    color: s.color || '', date: String(h.date || '').slice(0, 10), period: h.period === '' ? '' : Number(h.period),
    title: h.title, detail: h.detail, dueDate: String(h.dueDate || '').slice(0, 10), status: h.status,
    createdByName: h.createdByName, createdAt: h.createdAt, confirmedAt: h.confirmedAt,
    photoIds: hw_ids_(h.photoIds), noHomework: kc_true(h.noHomework)
  };
}

function hw_ids_(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(String); }

// การบ้านทั้งหมดของภาคเรียน (ไม่รวมรายการ "คาบนี้ไม่มีการบ้าน")
function hw_list_(term, opts) {
  opts = opts || {};
  return db_where('Homework', function (h) {
    if (String(h.term) !== term) return false;
    if (kc_true(h.noHomework)) return false;
    if (!opts.includeRejected && h.status === 'rejected') return false;
    if (opts.subjectId && h.subjectId !== opts.subjectId) return false;
    return true;
  }).sort(function (a, b) { return String(b.dueDate).localeCompare(String(a.dueDate)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
}

// สถานะของนักเรียน 1 คน ต่อการบ้าน 1 ชิ้น
function hw_studentState_(h, sub, today) {
  const due = String(h.dueDate || '').slice(0, 10);
  if (sub) {
    const late = due && String(sub.submittedAt).slice(0, 10) > due;
    if (sub.status === 'returned') return { key: 'returned', label: 'ครูส่งกลับให้แก้', late: late };
    if (sub.status === 'confirmed') return { key: 'confirmed', label: late ? 'ส่งช้า · ครูยืนยันแล้ว' : 'ครูยืนยันแล้ว', late: late };
    return { key: 'submitted', label: late ? 'ส่งช้า · รอครูตรวจ' : 'ส่งแล้ว · รอครูตรวจ', late: late };
  }
  if (due && due < today) return { key: 'overdue', label: 'ค้างส่ง', late: true };
  return { key: 'todo', label: 'ยังไม่ส่ง', late: false };
}

function hw_studentView_(studentId, term) {
  const subjects = hw_subjects_();
  const today = kc_today();
  const subs = {};
  db_where('Submissions', function (x) { return String(x.studentId) === String(studentId); })
    .forEach(function (x) { subs[x.hwId] = x; });
  const signs = {};
  db_all('Signoffs').forEach(function (x) { signs[x.hwId] = x; });
  return hw_list_(term).map(function (h) {
    const sub = subs[h.hwId] || null;
    const st = hw_studentState_(h, sub, today);
    return Object.assign(hw_public_(h, subjects), {
      state: st.key, stateLabel: st.label, late: st.late,
      submission: sub ? { method: sub.method, note: sub.note, fileIds: hw_ids_(sub.fileIds), submittedAt: sub.submittedAt,
        status: sub.status, reviewNote: sub.reviewNote, reviewedAt: sub.reviewedAt } : null,
      signedBy: signs[h.hwId] ? signs[h.hwId].signerName : ''
    });
  });
}

function hw_summary_(items) {
  const c = { total: items.length, submitted: 0, confirmed: 0, late: 0, overdue: 0, todo: 0, returned: 0 };
  items.forEach(function (i) {
    if (i.state === 'confirmed') c.confirmed++;
    if (i.state === 'submitted') c.submitted++;
    if (i.state === 'overdue') c.overdue++;
    if (i.state === 'todo') c.todo++;
    if (i.state === 'returned') c.returned++;
    if (i.late && (i.state === 'confirmed' || i.state === 'submitted')) c.late++;
  });
  const dueItems = items.filter(function (i) { return i.state !== 'todo'; }).length;
  c.rate = dueItems ? Math.round(100 * (c.confirmed + c.submitted) / dueItems) : 100;
  return c;
}

// รายชื่อนักเรียนพร้อมสถานะการส่งของการบ้าน 1 ชิ้น (ใช้ทั้งครูที่ปรึกษาและครูผู้สอน)
function hw_roster_(hwId) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  const today = kc_today();
  const subs = {};
  db_where('Submissions', function (x) { return x.hwId === hwId; }).forEach(function (x) { subs[x.studentId] = x; });
  const students = db_where('Students', function (s) { return String(s.status) !== 'moved'; })
    .sort(function (a, b) { return Number(a.no) - Number(b.no); });
  return students.map(function (s) {
    const sub = subs[s.studentId] || null;
    const st = hw_studentState_(h, sub, today);
    return {
      studentId: String(s.studentId), no: s.no, name: kc_studentName(s), nickname: s.nickname,
      state: st.key, stateLabel: st.label, late: st.late,
      method: sub ? sub.method : '', note: sub ? sub.note : '', fileIds: sub ? hw_ids_(sub.fileIds) : [],
      submittedAt: sub ? sub.submittedAt : '', reviewNote: sub ? sub.reviewNote : ''
    };
  });
}

// ─── การเปลี่ยนแปลง ─────────────────────────────────────────
// บันทึก/แก้ไขการบ้าน ; actor = { kind: 'teacher'|'rep'|'subject', name, studentId? , subjectId? }
function hw_save_(body, actor) {
  const term = kc_term(body);
  const noHw = kc_true(body.noHomework);
  const subjectId = String(body.subjectId || '');
  if (!db_find('Subjects', 'subjectId', subjectId)) fail('กรุณาเลือกวิชา');
  if (actor.kind === 'subject' && subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
  const rec = {
    term: term, subjectId: subjectId,
    date: kc_date(body.date, 'วันที่', true),
    period: body.period === '' || body.period == null ? '' : Number(body.period),
    title: noHw ? 'คาบนี้ไม่มีการบ้าน' : kc_txt(body.title, 200, 'ชื่องาน', true),
    detail: noHw ? '' : kc_txt(body.detail, 1000, 'รายละเอียด', false),
    dueDate: noHw ? '' : kc_date(body.dueDate, 'กำหนดส่ง', true),
    noHomework: noHw
  };
  const photos = hw_saveFiles_(body.photos, 'board');
  return db_lock(function () {
    if (body.hwId) {
      const old = db_find('Homework', 'hwId', body.hwId);
      if (!old) fail('ไม่พบการบ้านนี้');
      if (actor.kind === 'rep' && (old.createdBy !== actor.studentId || old.status !== 'pending')) {
        fail('แก้ได้เฉพาะรายการที่คุณบันทึกและครูยังไม่ยืนยัน');
      }
      if (actor.kind === 'subject' && old.subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
      const patch = Object.assign({}, rec);
      if (photos.length) patch.photoIds = hw_ids_(old.photoIds).concat(photos).join(',');
      if (actor.kind !== 'rep') { patch.status = 'confirmed'; patch.confirmedAt = old.confirmedAt || kc_iso(); }
      return db_update('Homework', 'hwId', body.hwId, patch);
    }
    const isRep = actor.kind === 'rep';
    return db_insert('Homework', Object.assign(rec, {
      hwId: kc_id('hw'), createdBy: isRep ? actor.studentId : actor.kind, createdByName: actor.name,
      createdAt: kc_iso(), status: isRep ? 'pending' : 'confirmed', confirmedAt: isRep ? '' : kc_iso(),
      photoIds: photos.join(',')
    }));
  });
}

function hw_setStatus_(hwId, status, actor) {
  if (['confirmed', 'rejected', 'pending'].indexOf(status) < 0) fail('สถานะไม่ถูกต้อง');
  return db_lock(function () {
    const h = db_find('Homework', 'hwId', hwId);
    if (!h) fail('ไม่พบการบ้านนี้');
    if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
    return db_update('Homework', 'hwId', hwId, { status: status, confirmedAt: status === 'confirmed' ? kc_iso() : '' });
  });
}

// นักเรียนส่งหลักฐาน
function hw_submit_(studentId, body) {
  const h = db_find('Homework', 'hwId', String(body.hwId || ''));
  if (!h || h.status === 'rejected' || kc_true(h.noHomework)) fail('ไม่พบการบ้านนี้');
  const method = ['photo', 'file', 'inperson'].indexOf(body.method) >= 0 ? body.method : 'photo';
  const note = kc_txt(body.note, 500, 'ข้อความถึงครู', false);
  const files = method === 'inperson' ? [] : hw_saveFiles_(body.files, 'sub-' + studentId);
  if (method !== 'inperson' && !files.length) fail('กรุณาแนบรูปหรือไฟล์อย่างน้อย 1 ไฟล์');
  return db_lock(function () {
    const old = db_where('Submissions', function (x) { return x.hwId === h.hwId && String(x.studentId) === String(studentId); })[0];
    const rec = { hwId: h.hwId, studentId: String(studentId), method: method, note: note, fileIds: files.join(','),
      submittedAt: kc_iso(), status: 'submitted', reviewedAt: '', reviewNote: '' };
    if (old) {
      if (old.status === 'confirmed') fail('ครูยืนยันการส่งงานนี้แล้ว');
      return db_update('Submissions', 'subId', old.subId, rec);
    }
    return db_insert('Submissions', Object.assign({ subId: kc_id('sub') }, rec));
  });
}

// ครูตรวจ: decision = confirm | return | received (รับตัวเล่มแล้ว สำหรับคนที่ยังไม่ได้ส่งในระบบ)
function hw_review_(hwId, studentId, decision, note, actor) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้ตรวจได้เฉพาะวิชาของคุณ');
  if (!db_find('Students', 'studentId', studentId)) fail('ไม่พบนักเรียน');
  note = kc_txt(note, 300, 'หมายเหตุ', false);
  return db_lock(function () {
    const old = db_where('Submissions', function (x) { return x.hwId === hwId && String(x.studentId) === String(studentId); })[0];
    if (decision === 'received') {
      const rec = { method: 'inperson', status: 'confirmed', reviewedAt: kc_iso(), reviewNote: note || 'ส่งตัวเล่มกับครู' };
      if (old) return db_update('Submissions', 'subId', old.subId, rec);
      return db_insert('Submissions', Object.assign({ subId: kc_id('sub'), hwId: hwId, studentId: String(studentId),
        note: '', fileIds: '', submittedAt: kc_iso() }, rec));
    }
    if (!old) fail('นักเรียนคนนี้ยังไม่ได้ส่งงาน');
    if (decision === 'confirm') return db_update('Submissions', 'subId', old.subId, { status: 'confirmed', reviewedAt: kc_iso(), reviewNote: note });
    if (decision === 'return') {
      if (!note) fail('กรุณาเขียนบอกนักเรียนว่าต้องแก้อะไร');
      return db_update('Submissions', 'subId', old.subId, { status: 'returned', reviewedAt: kc_iso(), reviewNote: note });
    }
    fail('คำสั่งไม่ถูกต้อง');
  });
}

function hw_sign_(hwId, signerName, signatureDataUrl, actor) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้ลงนามได้เฉพาะวิชาของคุณ');
  signerName = kc_txt(signerName, 100, 'ชื่อผู้ลงนาม', true);
  const ids = signatureDataUrl ? hw_saveFiles_([{ name: 'signature.png', dataUrl: signatureDataUrl }], 'sign') : [];
  return db_lock(function () {
    const rec = { hwId: hwId, signerName: signerName, signedAt: kc_iso(), signatureFileId: ids[0] || '' };
    if (db_find('Signoffs', 'hwId', hwId)) return db_update('Signoffs', 'hwId', hwId, rec);
    return db_insert('Signoffs', rec);
  });
}

// ─── ไฟล์หลักฐาน (Google Drive ของครูที่ปรึกษา ไม่เปิดสาธารณะ) ─────
function kc_storageFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('KC_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* โฟลเดอร์ถูกลบ สร้างใหม่ */ }
  }
  const folder = DriveApp.createFolder(HW_FOLDER_NAME);
  props.setProperty('KC_FOLDER_ID', folder.getId());
  return folder;
}

// files = [{ name, dataUrl: 'data:image/jpeg;base64,...' }]
function hw_saveFiles_(files, prefix) {
  if (!files || !files.length) return [];
  if (files.length > HW_MAX_FILES) fail('แนบได้ไม่เกิน ' + HW_MAX_FILES + ' ไฟล์');
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  const folder = kc_storageFolder_();
  return files.map(function (f, i) {
    const m = /^data:([\w/+.-]+);base64,(.+)$/.exec(String((f && f.dataUrl) || ''));
    if (!m || allowed.indexOf(m[1]) < 0) fail('รองรับเฉพาะรูปภาพหรือไฟล์ PDF');
    const bytes = Utilities.base64Decode(m[2]);
    if (bytes.length > HW_MAX_FILE_BYTES) fail('ไฟล์ใหญ่เกิน 5 MB');
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[m[1]];
    const name = prefix + '-' + kc_today() + '-' + (i + 1) + '.' + ext;
    return folder.createFile(Utilities.newBlob(bytes, m[1], name)).getId();
  });
}

// เปิดดูไฟล์: ผู้ขอต้องมีสิทธิ์เห็นการบ้านหรือการส่งที่ไฟล์นั้นสังกัด
// viewer = { kind: 'teacher' } | { kind: 'student'|'parent', studentId } | { kind: 'subject', subjectId }
function hw_file_(fileId, viewer) {
  fileId = String(fileId || '');
  if (!/^[\w-]{10,}$/.test(fileId)) fail('ไม่พบไฟล์');
  let allowed = viewer.kind === 'teacher';
  if (!allowed) {
    const hw = db_where('Homework', function (h) { return hw_ids_(h.photoIds).indexOf(fileId) >= 0; })[0];
    const sub = db_where('Submissions', function (x) { return hw_ids_(x.fileIds).indexOf(fileId) >= 0; })[0];
    if (hw && hw.status !== 'rejected') {
      allowed = viewer.kind === 'subject' ? hw.subjectId === viewer.subjectId : true;
    }
    if (!allowed && sub) {
      if (viewer.kind === 'subject') {
        const h = db_find('Homework', 'hwId', sub.hwId);
        allowed = !!h && h.subjectId === viewer.subjectId;
      } else {
        allowed = String(sub.studentId) === String(viewer.studentId);
      }
    }
  }
  if (!allowed && viewer.kind === 'student') {
    // ใบนำฝากเปิดได้เฉพาะเหรัญญิก รูปรายงานงานเปิดได้เฉพาะผู้รายงานหรือคนถือตำแหน่งเดียวกัน
    const rd = db_where('Rounds', function (r) { return String(r.depositSlip || '').split(',').indexOf(fileId) >= 0; })[0];
    if (rd) allowed = (viewer.positions || []).indexOf('treasurer') >= 0;
    const dr = db_where('DutyReports', function (r) { return String(r.photoIds || '').split(',').indexOf(fileId) >= 0; })[0];
    if (dr) allowed = String(dr.studentId) === String(viewer.studentId);
  }
  if (!allowed) fail('ไม่มีสิทธิ์เปิดไฟล์นี้');
  const blob = DriveApp.getFileById(fileId).getBlob();
  return { ok: true, name: blob.getName(), dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

// ── gas/Money.gs
// Money.gs — เงินห้อง เงินออม และเงินส่งต่อ (เก็บเป็นรอบ ตั้งรายการก่อนเก็บทุกครั้ง)
//
// รายการเก็บ (MoneyItems) = แม่แบบ เช่น เงินห้อง 20 บาท/เดือน
// รอบเก็บ (Rounds) = ครูเปิดรอบแล้วเลือกรายการ + แก้ยอดต่อคนได้ ข้อมูลเก็บเป็นสำเนา (items) ไม่ย้อนแก้เมื่อแม่แบบเปลี่ยน
// การรับเงิน (Payments) = ยอดที่เหรัญญิกรับในรอบนั้น ต่อ รายการ+นักเรียน (ตั้งค่าซ้ำได้ ใช้ค่าล่าสุด)
// เงินออม (itemId = 'savings') ไม่มียอดเรียกเก็บ แต่ละคนฝากไม่เท่ากัน
// ยอดค้าง = ยอดเรียกเก็บทุกรอบก่อนหน้า + รอบนี้ − ยอดที่จ่ายแล้ว จ่ายเป็นงวดได้เมื่อรายการอนุญาต

const MONEY_SAVINGS = 'savings';
const MONEY_MAX = 100000;

// ─── รายการเก็บ ─────────────────────────────────────────────
function m_amount_(v, label) {
  const n = Number(v);
  if (!isFinite(n) || n < 0 || n > MONEY_MAX) fail(label + 'ไม่ถูกต้อง');
  return Math.round(n * 100) / 100;
}

function m_itemsList_() {
  return { ok: true, items: db_all('MoneyItems').map(m_itemOut_) };
}
function m_itemOut_(i) {
  return Object.assign({}, i, { amount: Number(i.amount) || 0, allowPartial: kc_true(i.allowPartial), active: i.active === '' ? true : kc_true(i.active),
    studentIds: String(i.studentIds || '').split(',').filter(String) });
}

function m_itemSave_(it) {
  const name = kc_txt(it.name, 60, 'ชื่อรายการ', true);
  const kind = ['weekly', 'monthly', 'once'].indexOf(it.kind) >= 0 ? it.kind : 'monthly';
  const dest = it.dest === 'forward' ? 'forward' : 'fund';
  const audience = it.audience === 'selected' ? 'selected' : 'all';
  const known = {};
  db_all('Students').forEach(function (s) { known[String(s.studentId)] = true; });
  const ids = audience === 'selected' ? (it.studentIds || []).map(String).filter(function (x) { return known[x]; }) : [];
  if (audience === 'selected' && !ids.length) fail('กรุณาเลือกนักเรียนที่ต้องจ่ายรายการนี้');
  const rec = { name: name, amount: m_amount_(it.amount, 'ยอดเงิน'), kind: kind, dest: dest, allowPartial: !!it.allowPartial,
    audience: audience, studentIds: ids.join(','), note: kc_txt(it.note, 200, 'หมายเหตุ', false), active: it.active === false ? false : true };
  return db_lock(function () {
    if (it.itemId) {
      const r = db_update('MoneyItems', 'itemId', it.itemId, rec);
      if (!r) fail('ไม่พบรายการนี้');
      return m_itemOut_(r);
    }
    return m_itemOut_(db_insert('MoneyItems', Object.assign({ itemId: kc_id('mi'), createdAt: kc_iso() }, rec)));
  });
}

function m_itemDelete_(itemId) {
  return db_lock(function () {
    const used = db_all('Rounds').some(function (r) { return m_roundItems_(r).some(function (i) { return i.itemId === itemId; }); });
    if (used) { db_update('MoneyItems', 'itemId', itemId, { active: false }); return { ok: true, archived: true }; }
    db_delete('MoneyItems', function (i) { return i.itemId === itemId; });
    return { ok: true, deleted: true };
  });
}

// ─── รอบเก็บ ────────────────────────────────────────────────
function m_roundItems_(r) {
  try { return JSON.parse(r.items || '[]'); } catch (e) { return []; }
}
function m_roundOut_(r) {
  return Object.assign({}, r, { items: m_roundItems_(r), depositAmount: r.depositAmount === '' ? null : Number(r.depositAmount),
    depositSlip: String(r.depositSlip || '').split(',').filter(String) });
}
function m_students_() {
  return db_all('Students').filter(function (s) { return String(s.status || 'active') !== 'left'; })
    .sort(function (a, b) { return Number(a.no) - Number(b.no); });
}
function m_applies_(item, sid) {
  return item.audience !== 'selected' || (item.studentIds || []).indexOf(String(sid)) >= 0;
}

function m_roundOpen_(body, user) {
  const date = kc_date(body.date || kc_today(), 'วันที่เก็บเงิน', true);
  const picked = body.items || [];
  if (picked.length > 20) fail('เลือกรายการได้ไม่เกิน 20 รายการ');
  const items = picked.map(function (p) {
    const m = db_find('MoneyItems', 'itemId', p.itemId);
    if (!m) fail('ไม่พบรายการเก็บเงินที่เลือก');
    const o = m_itemOut_(m);
    return { itemId: o.itemId, name: o.name, amount: p.amount === undefined ? o.amount : m_amount_(p.amount, 'ยอดของ ' + o.name),
      dest: o.dest, allowPartial: o.allowPartial, audience: o.audience, studentIds: o.studentIds, kind: o.kind };
  });
  return db_lock(function () {
    if (db_where('Rounds', function (r) { return r.status === 'open'; }).length) fail('มีรอบที่ยังเปิดอยู่ กรุณาปิดรอบนั้นก่อน');
    const r = db_insert('Rounds', { roundId: kc_id('rd'), date: date, status: 'open', items: JSON.stringify(items), openedAt: kc_iso(),
      depositAmount: '', depositNote: '', closedBy: '' });
    return m_roundOut_(r);
  });
}

function m_roundsList_() {
  const rounds = db_all('Rounds'), pays = db_all('Payments');
  return { ok: true, rounds: rounds.map(function (r) {
    const o = m_roundOut_(r);
    o.totals = m_totals_(o, pays.filter(function (p) { return p.roundId === r.roundId; }));
    return o;
  }).reverse() };
}

function m_totals_(round, pays) {
  const t = { savings: 0, savingsCount: 0, fund: 0, forward: 0, perItem: {} };
  const dest = {};
  round.items.forEach(function (i) { dest[i.itemId] = i.dest; t.perItem[i.itemId] = 0; });
  pays.forEach(function (p) {
    const a = Number(p.amount) || 0;
    if (p.itemId === MONEY_SAVINGS) { t.savings += a; t.savingsCount++; return; }
    t.perItem[p.itemId] = (t.perItem[p.itemId] || 0) + a;
    if (dest[p.itemId] === 'forward') t.forward += a; else t.fund += a;
  });
  t.expectedDeposit = t.savings;
  return t;
}

// ตารางรายคนของรอบหนึ่ง: ยอดค้างก่อนรอบ เรียกเก็บรอบนี้ จ่ายแล้วในรอบนี้ คงค้าง
function m_roundGet_(roundId) {
  const all = db_all('Rounds');
  const idx = all.findIndex(function (r) { return r.roundId === roundId; });
  if (idx < 0) fail('ไม่พบรอบเก็บเงินนี้');
  const round = m_roundOut_(all[idx]);
  const pays = db_all('Payments');
  const before = all.slice(0, idx).map(m_roundOut_);
  const beforeIds = {};
  before.forEach(function (r) { beforeIds[r.roundId] = true; });
  const prevSavingsRound = before.length ? before[before.length - 1] : null;
  const rows = m_students_().map(function (s) {
    const sid = String(s.studentId), mine = pays.filter(function (p) { return String(p.studentId) === sid; });
    const row = { studentId: sid, no: s.no, name: kc_studentName(s), nickname: s.nickname, items: {}, savings: null, savingsPrev: 0 };
    const sav = mine.filter(function (p) { return p.roundId === roundId && p.itemId === MONEY_SAVINGS; })[0];
    row.savings = sav ? Number(sav.amount) : null;
    for (let k = before.length - 1; k >= 0; k--) {
      const q = mine.filter(function (p) { return p.roundId === before[k].roundId && p.itemId === MONEY_SAVINGS; })[0];
      if (q) { row.savingsPrev = Number(q.amount); break; }
    }
    round.items.forEach(function (it) {
      if (!m_applies_(it, sid)) return;
      let owedBefore = 0;
      before.forEach(function (r) {
        r.items.forEach(function (x) { if (x.itemId === it.itemId && m_applies_(x, sid)) owedBefore += Number(x.amount) || 0; });
      });
      const paidBefore = mine.filter(function (p) { return p.itemId === it.itemId && beforeIds[p.roundId]; })
        .reduce(function (a, p) { return a + Number(p.amount); }, 0);
      const paid = mine.filter(function (p) { return p.itemId === it.itemId && p.roundId === roundId; })
        .reduce(function (a, p) { return a + Number(p.amount); }, 0);
      const carry = Math.max(0, owedBefore - paidBefore);
      const due = carry + Number(it.amount);
      row.items[it.itemId] = { carry: carry, charge: Number(it.amount), due: due, paid: paid, balance: Math.max(0, due - paid) };
    });
    return row;
  });
  return { ok: true, round: round, rows: rows, totals: m_totals_(round, pays.filter(function (p) { return p.roundId === roundId; })),
    prevDate: prevSavingsRound ? prevSavingsRound.date : '' };
}

// entries = [{ itemId, studentId, amount }]  amount = ยอดรวมที่จ่ายในรอบนี้ (0 = ล้างค่า / ไม่ฝาก)
function m_payMany_(roundId, entries, who) {
  if (!entries || !entries.length) fail('ไม่มีรายการที่จะบันทึก');
  if (entries.length > 200) fail('บันทึกได้ครั้งละไม่เกิน 200 รายการ');
  return db_lock(function () {
    const round = db_find('Rounds', 'roundId', roundId);
    if (!round) fail('ไม่พบรอบเก็บเงินนี้');
    if (round.status !== 'open') fail('รอบนี้ปิดแล้ว แก้ไขยอดไม่ได้');
    const view = m_roundGet_(roundId);
    const byStudent = {};
    view.rows.forEach(function (r) { byStudent[r.studentId] = r; });
    const writes = [];
    entries.forEach(function (e) {
      const sid = String(e.studentId), row = byStudent[sid];
      if (!row) fail('ไม่พบนักเรียนรหัส ' + sid);
      const amt = m_amount_(e.amount, 'ยอดเงิน');
      if (e.itemId !== MONEY_SAVINGS) {
        const it = view.round.items.find(function (x) { return x.itemId === e.itemId; });
        const cell = row.items[e.itemId];
        if (!it || !cell) fail('นักเรียนคนนี้ไม่ต้องจ่ายรายการนี้');
        if (amt > cell.due) fail('ยอดเกินที่ต้องจ่าย (' + cell.due + ' บาท)');
        if (!it.allowPartial && amt > 0 && amt !== cell.due) fail('รายการ ' + it.name + ' ต้องจ่ายเต็มจำนวน ' + cell.due + ' บาท');
      }
      writes.push({ itemId: String(e.itemId), studentId: sid, amount: amt });
    });
    writes.forEach(function (w) {
      db_delete('Payments', function (p) { return p.roundId === roundId && p.itemId === w.itemId && String(p.studentId) === w.studentId; });
      if (w.amount > 0) db_insert('Payments', { payId: kc_id('py'), roundId: roundId, itemId: w.itemId, studentId: w.studentId,
        amount: w.amount, paidAt: kc_iso(), recordedBy: who });
    });
    return m_roundGet_(roundId);
  });
}

// ปิดรอบ + บันทึกยอดนำฝากจริง (เหรัญญิกหรือครู)
function m_close_(body, who) {
  const roundId = String(body.roundId || '');
  const dep = m_amount_(body.depositAmount, 'ยอดนำฝาก');
  const slip = hw_saveFiles_(body.slips, 'slip');
  return db_lock(function () {
    const r = db_find('Rounds', 'roundId', roundId);
    if (!r) fail('ไม่พบรอบเก็บเงินนี้');
    if (r.status !== 'open') fail('รอบนี้ปิดไปแล้ว');
    const patch = { status: 'closed', closedAt: kc_iso(), depositAmount: dep, closedBy: who, depositDate: kc_date(body.depositDate || kc_today(), 'วันที่นำฝาก', true),
      depositNote: kc_txt(body.depositNote, 300, 'หมายเหตุ', false), reviewNote: '' };
    if (slip.length) patch.depositSlip = slip.join(',');
    db_update('Rounds', 'roundId', roundId, patch);
    return m_roundGet_(roundId);
  });
}

function m_review_(roundId, decision, note) {
  note = kc_txt(note, 300, 'หมายเหตุ', false);
  return db_lock(function () {
    const r = db_find('Rounds', 'roundId', roundId);
    if (!r) fail('ไม่พบรอบเก็บเงินนี้');
    if (r.status !== 'closed') fail('รอบนี้ยังไม่ได้ปิดรอบ');
    if (decision === 'approve') db_update('Rounds', 'roundId', roundId, { status: 'reviewed', reviewedAt: kc_iso(), reviewNote: note });
    else if (decision === 'return') {
      if (!note) fail('กรุณาระบุเหตุผลที่ส่งกลับ');
      db_update('Rounds', 'roundId', roundId, { status: 'open', reviewNote: note, closedAt: '' });
    } else fail('คำสั่งไม่ถูกต้อง');
    return m_roundGet_(roundId);
  });
}

// ─── ประวัติรายคน ───────────────────────────────────────────
function m_student_(sid) {
  sid = String(sid);
  const s = db_find('Students', 'studentId', sid);
  if (!s) fail('ไม่พบนักเรียน');
  const rounds = db_all('Rounds').map(m_roundOut_), pays = db_all('Payments').filter(function (p) { return String(p.studentId) === sid; });
  const items = {}, history = [], savings = [];
  let savTotal = 0;
  rounds.forEach(function (r) {
    const rp = pays.filter(function (p) { return p.roundId === r.roundId; });
    const sv = rp.filter(function (p) { return p.itemId === MONEY_SAVINGS; })[0];
    if (sv) { savTotal += Number(sv.amount); savings.push({ roundId: r.roundId, date: r.date, amount: Number(sv.amount), total: savTotal, status: r.status }); }
    r.items.forEach(function (it) {
      if (!m_applies_(it, sid)) return;
      const a = items[it.itemId] = items[it.itemId] || { itemId: it.itemId, name: it.name, dest: it.dest, allowPartial: it.allowPartial, charged: 0, paid: 0, rows: [] };
      const paid = rp.filter(function (p) { return p.itemId === it.itemId; }).reduce(function (x, p) { return x + Number(p.amount); }, 0);
      a.charged += Number(it.amount); a.paid += paid;
      a.rows.push({ roundId: r.roundId, date: r.date, charge: Number(it.amount), paid: paid, balance: a.charged - a.paid, open: r.status === 'open' });
    });
  });
  Object.keys(items).forEach(function (k) { items[k].balance = Math.max(0, items[k].charged - items[k].paid); history.push(items[k]); });
  return { ok: true, student: { studentId: sid, no: s.no, name: kc_studentName(s), nickname: s.nickname },
    savings: savings, savingsTotal: savTotal, items: history,
    owed: history.reduce(function (a, i) { return a + i.balance; }, 0) };
}

// ภาพรวมของครู: ยอดค้างรายคนและยอดสะสม
function m_overview_() {
  const students = m_students_();
  const owing = [];
  students.forEach(function (s) {
    const l = m_student_(s.studentId);
    if (l.owed > 0) owing.push({ studentId: String(s.studentId), no: s.no, nickname: s.nickname, name: l.student.name, owed: l.owed,
      items: l.items.filter(function (i) { return i.balance > 0; }).map(function (i) { return { name: i.name, balance: i.balance }; }) });
  });
  const rounds = db_all('Rounds').map(m_roundOut_), pays = db_all('Payments');
  let savings = 0, fund = 0, forward = 0;
  rounds.forEach(function (r) { const t = m_totals_(r, pays.filter(function (p) { return p.roundId === r.roundId; })); savings += t.savings; fund += t.fund; forward += t.forward; });
  return { ok: true, owing: owing, totals: { savings: savings, fund: fund, forward: forward },
    current: (rounds.filter(function (r) { return r.status === 'open' || r.status === 'closed'; }).pop() || {}).roundId || '' };
}

// ─── เหรัญญิก ───────────────────────────────────────────────
function m_needTreasurer_(user) {
  if (user.positions.indexOf('treasurer') < 0) fail('เฉพาะเหรัญญิกของห้องเท่านั้น');
}
function m_treasurerRound_() {
  const rs = db_all('Rounds').filter(function (r) { return r.status === 'open' || r.status === 'closed'; });
  const cur = rs.length ? rs[rs.length - 1] : null;
  const list = m_roundsList_().rounds.slice(0, 6).map(function (r) { return { roundId: r.roundId, date: r.date, status: r.status, totals: r.totals, depositAmount: r.depositAmount }; });
  return Object.assign({ ok: true, history: list }, cur ? m_roundGet_(cur.roundId) : { round: null, rows: [], totals: null });
}

// ── gas/Parent.gs
// Parent.gs — หน้าของผู้ปกครอง (เห็นเฉพาะข้อมูลของลูกตัวเอง)

const PARENT_ACTIONS = ['pHome', 'pHomework', 'pDay', 'pMoney', 'file'];

function parentApi(action, body, user) {
  const term = kc_term(body);
  const sid = user.studentId;
  switch (action) {
    case 'pHome': return p_home_(sid, term);
    case 'pHomework': {
      const items = hw_studentView_(sid, term);
      return { ok: true, term: term, homework: items, summary: hw_summary_(items) };
    }
    case 'pDay': return { ok: true, date: s_date_(body.date), periods: tt_day_(term, s_date_(body.date), sid) };
    case 'pMoney': return m_student_(sid);
    case 'file': return hw_file_(body.fileId, { kind: 'parent', studentId: sid });
  }
  return { ok: false, error: 'Unknown action' };
}

function p_home_(sid, term) {
  const s = db_find('Students', 'studentId', sid);
  const items = hw_studentView_(sid, term);
  const teacher = db_where('Members', function (m) { return String(m.active).toLowerCase() !== 'false'; })[0];
  return {
    ok: true, term: term, className: kc_setting('className', ''),
    student: { studentId: String(s.studentId), no: s.no, name: kc_studentName(s), nickname: s.nickname },
    summary: hw_summary_(items),
    overdue: items.filter(function (i) { return i.state === 'overdue' || i.state === 'returned'; }),
    upcoming: items.filter(function (i) { return i.state === 'todo'; })
      .sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); }).slice(0, 5),
    teacherName: teacher ? teacher.name : ''
  };
}

// ── gas/Student.gs
// Student.gs — หน้าบ้านของนักเรียน และงานของหัวหน้าห้อง (ตัวแทนบันทึกการบ้านรายวัน)

const STUDENT_ACTIONS = ['sHome', 'sDay', 'sHomework', 'sSubmit', 'sProfile', 'repDay', 'repSave', 'repDelete',
  'sMoney', 'sDuties', 'sDutyReport', 'cRound', 'cPay', 'cClose', 'file'];

function studentApi(action, body, user) {
  const term = kc_term(body);
  const sid = user.studentId;
  switch (action) {
    case 'sHome': return s_home_(user, term);
    case 'sDay': return { ok: true, date: s_date_(body.date), periods: tt_day_(term, s_date_(body.date), sid) };
    case 'sHomework': {
      const items = hw_studentView_(sid, term);
      return { ok: true, term: term, homework: items, summary: hw_summary_(items) };
    }
    case 'sSubmit': return { ok: true, submission: hw_submit_(sid, body) };
    case 'sProfile': return s_profile_(sid);
    case 'repDay': s_needRep_(user); return { ok: true, date: s_date_(body.date), periods: tt_day_(term, s_date_(body.date), null) };
    case 'repSave': s_needRep_(user); return { ok: true, homework: hw_save_(body, { kind: 'rep', name: user.nickname || user.name, studentId: sid }) };
    case 'repDelete': s_needRep_(user); return s_repDelete_(sid, String(body.hwId || ''));
    case 'sMoney': return m_student_(sid);
    case 'sDuties': return d_studentList_(user);
    case 'sDutyReport': return { ok: true, report: d_report_(user, body) };
    case 'cRound': m_needTreasurer_(user); return body.roundId ? m_roundGet_(String(body.roundId)) : m_treasurerRound_();
    case 'cPay': m_needTreasurer_(user); return m_payMany_(String(body.roundId || ''), body.entries, 'เหรัญญิก ' + (user.nickname || user.name));
    case 'cClose': m_needTreasurer_(user); return m_close_(body, 'เหรัญญิก ' + (user.nickname || user.name));
    case 'file': return hw_file_(body.fileId, { kind: 'student', studentId: sid, positions: user.positions || [] });
  }
  return { ok: false, error: 'Unknown action' };
}

function s_date_(d) {
  d = String(d || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : kc_today();
}

function s_needRep_(user) {
  if (!user.isRep) fail('เฉพาะตัวแทนห้องที่ครูกำหนดเท่านั้น');
}

function s_home_(user, term) {
  const items = hw_studentView_(user.studentId, term);
  const today = kc_today();
  const periods = tt_day_(term, today, user.studentId);
  return {
    ok: true, user: publicUser(user), term: term, today: today, className: kc_setting('className', ''),
    summary: hw_summary_(items),
    todo: items.filter(function (i) { return ['todo', 'overdue', 'returned'].indexOf(i.state) >= 0; })
      .sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); }).slice(0, 6),
    todayPeriods: periods.length, todayRecorded: periods.filter(function (p) { return p.recorded; }).length
  };
}

function s_profile_(studentId) {
  const s = db_find('Students', 'studentId', studentId);
  return {
    ok: true,
    student: { studentId: String(s.studentId), no: s.no, name: kc_studentName(s), nickname: s.nickname, email: s.email, isRep: kc_canRecord(s), positions: kc_positions(s) },
    className: kc_setting('className', ''), term: kc_setting('term', '')
  };
}

function s_repDelete_(studentId, hwId) {
  return db_lock(function () {
    const h = db_find('Homework', 'hwId', hwId);
    if (!h || h.createdBy !== studentId || h.status !== 'pending') fail('ลบได้เฉพาะรายการที่คุณบันทึกและครูยังไม่ยืนยัน');
    db_delete('Homework', function (x) { return x.hwId === hwId; });
    return { ok: true };
  });
}

// ── gas/Subject.gs
// Subject.gs — หน้าของครูผู้สอนที่เปิดจากลิงก์ส่วนตัว (ไม่ต้องล็อกอิน ไม่ต้องใส่รหัส)
// ลิงก์ = รหัสสุ่มยาว 48 ตัว ผูกกับวิชาเดียวในห้องนี้ ; ครูที่ปรึกษาออกลิงก์ใหม่ได้ทุกเมื่อ ลิงก์เดิมจะใช้ไม่ได้ทันที
// ครูผู้สอนเห็นเฉพาะการบ้านและหลักฐานของวิชาตัวเอง ไม่เห็นข้อมูลผู้ปกครอง เงินห้อง หรือวิชาอื่น

const SUBJECT_ACTIONS = ['subjectGet', 'subjectRoster', 'subjectHwSave', 'subjectHwStatus', 'subjectReview', 'subjectSign', 'subjectFile'];

function subjectApi(action, body) {
  const subject = sj_verify_(body.k);
  if (!subject) return { ok: false, error: 'ลิงก์นี้ใช้ไม่ได้แล้ว กรุณาขอลิงก์ใหม่จากครูที่ปรึกษา' };
  const actor = { kind: 'subject', subjectId: subject.subjectId, name: subject.teacherName || 'ครูผู้สอน' };
  switch (action) {
    case 'subjectGet': return sj_get_(subject, body);
    case 'subjectRoster': {
      const h = db_find('Homework', 'hwId', String(body.hwId || ''));
      if (!h || h.subjectId !== subject.subjectId) fail('ไม่พบการบ้านนี้');
      return { ok: true, homework: hw_public_(h, hw_subjects_()), roster: hw_roster_(h.hwId), signoff: db_find('Signoffs', 'hwId', h.hwId) };
    }
    case 'subjectHwSave': return { ok: true, homework: hw_save_(Object.assign({}, body, { subjectId: subject.subjectId }), actor) };
    case 'subjectHwStatus': return { ok: true, homework: hw_setStatus_(String(body.hwId), String(body.status), actor) };
    case 'subjectReview': return { ok: true, result: hw_review_(String(body.hwId), String(body.studentId), String(body.decision), body.note, actor) };
    case 'subjectSign': return { ok: true, signoff: hw_sign_(String(body.hwId), body.signerName || actor.name, body.signature, actor) };
    case 'subjectFile': return hw_file_(body.fileId, { kind: 'subject', subjectId: subject.subjectId });
  }
  return { ok: false, error: 'Unknown action' };
}

function sj_verify_(k) {
  k = String(k || '');
  if (k.indexOf('kt_') !== 0 || k.length < 40 || k.length > 80) return null;
  const s = db_find('Subjects', 'linkToken', k);
  if (!s || String(s.active).toLowerCase() === 'false') return null;
  return s;
}

function sj_get_(subject, body) {
  const term = kc_term(body);
  db_lock(function () {
    db_update('Subjects', 'subjectId', subject.subjectId,
      { linkOpenedAt: kc_iso(), linkOpenCount: Number(subject.linkOpenCount || 0) + 1 });
  });
  const subjects = hw_subjects_();
  const subs = db_all('Submissions');
  const signs = {};
  db_all('Signoffs').forEach(function (x) { signs[x.hwId] = x; });
  const total = db_where('Students', function (s) { return String(s.status) !== 'moved'; }).length;
  const today = kc_today();
  const items = hw_list_(term, { subjectId: subject.subjectId }).map(function (h) {
    const mine = subs.filter(function (x) { return x.hwId === h.hwId; });
    const overdue = h.status === 'confirmed' && String(h.dueDate).slice(0, 10) < today ? total - mine.length : 0;
    return Object.assign(hw_public_(h, subjects), {
      total: total, submitted: mine.length,
      waitingReview: mine.filter(function (x) { return x.status === 'submitted'; }).length,
      confirmedCount: mine.filter(function (x) { return x.status === 'confirmed'; }).length,
      overdue: Math.max(0, overdue), signedBy: signs[h.hwId] ? signs[h.hwId].signerName : ''
    });
  });
  return {
    ok: true, term: term, className: kc_setting('className', ''),
    subject: { subjectId: subject.subjectId, code: subject.code, name: subject.name, teacherName: subject.teacherName, room: subject.room },
    homework: items
  };
}

// ── gas/Teacher.gs
// Teacher.gs — หลังบ้านของครูที่ปรึกษา

const TEACHER_ACTIONS = [
  'dashboard', 'settingsSave',
  'studentsList', 'studentSave', 'studentsImport', 'studentRemove',
  'parentSave', 'parentDelete', 'parentCodeIssue',
  'subjectsList', 'subjectSave', 'subjectLinkIssue', 'subjectLinkSent',
  'timetableGet', 'timetableSave', 'periodsSave',
  'homeworkList', 'homeworkSave', 'homeworkStatus', 'homeworkDelete', 'homeworkRoster', 'homeworkReview',
  'moneyItems', 'moneyItemSave', 'moneyItemDelete', 'moneyRounds', 'moneyRoundOpen', 'moneyRound', 'moneyPay', 'moneyClose', 'moneyReview', 'moneyStudent', 'moneyOverview',
  'dutiesList', 'dutySave', 'dutyDelete',
  'file'
];

function teacherApi(action, body, user) {
  const actor = { kind: 'teacher', name: user.name };
  switch (action) {
    case 'dashboard': return t_dashboard_(body);
    case 'settingsSave': return t_settingsSave_(body);
    case 'studentsList': return t_studentsList_();
    case 'studentSave': return { ok: true, student: t_studentSave_(body.student || {}) };
    case 'studentsImport': return t_studentsImport_(body.rows || []);
    case 'studentRemove': return t_studentRemove_(String(body.studentId || ''));
    case 'parentSave': return { ok: true, parent: t_parentSave_(body.parent || {}) };
    case 'parentDelete': return { ok: true, deleted: db_lock(function () { return db_delete('Parents', function (p) { return p.parentId === body.parentId; }); }) };
    case 'parentCodeIssue': return { ok: true, studentId: String(body.studentId), code: authIssueParentCode(body.studentId) };
    case 'subjectsList': return t_subjectsList_();
    case 'subjectSave': return { ok: true, subject: t_subjectSave_(body.subject || {}) };
    case 'subjectLinkIssue': return t_subjectLinkIssue_(String(body.subjectId || ''));
    case 'subjectLinkSent': return db_lock(function () {
      return { ok: !!db_update('Subjects', 'subjectId', body.subjectId, { linkSentAt: kc_iso() }) };
    });
    case 'timetableGet': return tt_get_(kc_term(body), true);
    case 'timetableSave': return t_timetableSave_(body);
    case 'periodsSave': return t_periodsSave_(body.periods || []);
    case 'homeworkList': return t_homeworkList_(body);
    case 'homeworkSave': return { ok: true, homework: hw_save_(body, actor) };
    case 'homeworkStatus': return { ok: true, homework: hw_setStatus_(String(body.hwId), String(body.status), actor) };
    case 'homeworkDelete': return db_lock(function () {
      db_delete('Submissions', function (x) { return x.hwId === body.hwId; });
      return { ok: true, deleted: db_delete('Homework', function (h) { return h.hwId === body.hwId; }) };
    });
    case 'homeworkRoster': return t_roster_(String(body.hwId || ''));
    case 'homeworkReview': return { ok: true, result: hw_review_(String(body.hwId), String(body.studentId), String(body.decision), body.note, actor) };
    case 'moneyItems': return m_itemsList_();
    case 'moneyItemSave': return { ok: true, item: m_itemSave_(body.item || {}) };
    case 'moneyItemDelete': return m_itemDelete_(String(body.itemId || ''));
    case 'moneyRounds': return m_roundsList_();
    case 'moneyRoundOpen': return { ok: true, round: m_roundOpen_(body, user) };
    case 'moneyRound': return m_roundGet_(String(body.roundId || ''));
    case 'moneyPay': return m_payMany_(String(body.roundId || ''), body.entries, 'teacher');
    case 'moneyClose': return m_close_(body, 'teacher');
    case 'moneyReview': return m_review_(String(body.roundId || ''), String(body.decision || ''), body.note);
    case 'moneyStudent': return m_student_(body.studentId);
    case 'moneyOverview': return m_overview_();
    case 'dutiesList': return d_teacherList_(body);
    case 'dutySave': return { ok: true, duty: d_save_(body.duty || {}) };
    case 'dutyDelete': return d_delete_(String(body.dutyId || ''));
    case 'file': return hw_file_(body.fileId, { kind: 'teacher' });
  }
  return { ok: false, error: 'Unknown action' };
}

// ─── ภาพรวม ────────────────────────────────────────────────
function t_dashboard_(body) {
  const term = kc_term(body);
  const today = kc_today();
  const students = db_where('Students', function (s) { return String(s.status) !== 'moved'; });
  const items = hw_list_(term);
  const subs = db_all('Submissions');
  const subjects = hw_subjects_();
  const pending = items.filter(function (h) { return h.status === 'pending'; });
  const waitingReview = subs.filter(function (x) { return x.status === 'submitted'; }).length;

  // นักเรียนที่ค้างส่งมากที่สุด
  const due = items.filter(function (h) { return h.status === 'confirmed' && String(h.dueDate).slice(0, 10) < today; });
  const has = {};
  subs.forEach(function (x) { has[x.hwId + '|' + x.studentId] = true; });
  const overdue = students.map(function (s) {
    const n = due.filter(function (h) { return !has[h.hwId + '|' + s.studentId]; }).length;
    return { studentId: String(s.studentId), no: s.no, name: kc_studentName(s), nickname: s.nickname, overdue: n };
  }).filter(function (x) { return x.overdue > 0; }).sort(function (a, b) { return b.overdue - a.overdue; });

  const dueSoon = items.filter(function (h) { return String(h.dueDate).slice(0, 10) >= today; })
    .sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); }).slice(0, 8)
    .map(function (h) {
      const done = subs.filter(function (x) { return x.hwId === h.hwId; }).length;
      return Object.assign(hw_public_(h, subjects), { submitted: done, total: students.length });
    });

  const tt = tt_get_(term, false);
  const dow = tt_dow_(today);
  const todaySlots = tt.slots.filter(function (s) { return s.day === dow; });
  const recordedToday = db_where('Homework', function (h) { return String(h.date).slice(0, 10) === today && String(h.term) === term; });

  return {
    ok: true, term: term, today: today, className: kc_setting('className', ''),
    counts: {
      students: students.length, pendingConfirm: pending.length, waitingReview: waitingReview,
      overdueStudents: overdue.length,
      parentsLinked: db_where('ParentAccess', function (a) { return !a.revokedAt && a.lastLoginAt; }).length
    },
    pending: pending.map(function (h) { return hw_public_(h, subjects); }),
    overdue: overdue.slice(0, 10),
    dueSoon: dueSoon,
    todayPeriods: todaySlots.length,
    todayRecorded: todaySlots.filter(function (s) {
      return recordedToday.some(function (h) { return Number(h.period) === s.period; });
    }).length
  };
}

function t_settingsSave_(body) {
  const allowed = { className: 40, term: 10, schoolName: 120 };
  return db_lock(function () {
    Object.keys(allowed).forEach(function (k) {
      if (body[k] === undefined) return;
      const v = kc_txt(body[k], allowed[k], k, false);
      if (k === 'term' && !/^\d\/\d{4}$/.test(v)) fail('ภาคเรียนต้องเป็นรูปแบบ 2/2569');
      if (db_find('Settings', 'key', k)) db_update('Settings', 'key', k, { value: v });
      else db_insert('Settings', { key: k, value: v });
    });
    return { ok: true };
  });
}

// ─── นักเรียนและผู้ปกครอง ───────────────────────────────────
function t_positions_(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(',');
  const out = [];
  list.forEach(function (k) { k = String(k).trim(); if (KC_POSITIONS[k] && out.indexOf(k) < 0) out.push(k); });
  return out.join(',');
}

function t_studentsList_() {
  const parents = db_all('Parents');
  const access = {};
  db_all('ParentAccess').forEach(function (a) { access[a.studentId] = a; });
  const students = db_all('Students').sort(function (a, b) { return Number(a.no) - Number(b.no); }).map(function (s) {
    const a = access[s.studentId];
    return Object.assign(s, {
      studentId: String(s.studentId), isRep: kc_true(s.isRep), canRecord: kc_canRecord(s), positions: kc_positions(s), name: kc_studentName(s),
      parents: parents.filter(function (p) { return String(p.studentId) === String(s.studentId); }),
      parentAccess: a && !a.revokedAt ? { issuedAt: a.issuedAt, lastLoginAt: a.lastLoginAt, loginCount: Number(a.loginCount || 0) } : null
    });
  });
  return { ok: true, students: students, className: kc_setting('className', ''), term: kc_setting('term', '') };
}

function t_studentSave_(s) {
  const studentId = String(s.studentId || '').replace(/\D/g, '');
  if (!studentId) fail('กรุณากรอกเลขประจำตัวนักเรียน (ตัวเลข)');
  const email = kc_txt(s.email, 120, 'อีเมล', false).toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('อีเมลไม่ถูกต้อง');
  const rec = {
    studentId: studentId, no: Number(s.no) || '',
    prefix: kc_txt(s.prefix, 20, 'คำนำหน้า', false),
    firstName: kc_txt(s.firstName, 60, 'ชื่อ', true), lastName: kc_txt(s.lastName, 60, 'นามสกุล', false),
    nickname: kc_txt(s.nickname, 30, 'ชื่อเล่น', false), email: email,
    phone: kc_txt(s.phone, 30, 'เบอร์โทร', false), birthDate: kc_date(s.birthDate, 'วันเกิด', false),
    bloodGroup: kc_txt(s.bloodGroup, 5, 'กรุ๊ปเลือด', false), health: kc_txt(s.health, 300, 'โรคประจำตัว/แพ้', false),
    address: kc_txt(s.address, 300, 'ที่อยู่', false), travel: kc_txt(s.travel, 60, 'การเดินทาง', false),
    isRep: kc_true(s.isRep), position: t_positions_(s.position), status: s.status === 'moved' ? 'moved' : 'active', note: kc_txt(s.note, 500, 'บันทึก', false)
  };
  return db_lock(function () {
    if (email) {
      const dup = db_where('Students', function (x) { return String(x.email).toLowerCase() === email && String(x.studentId) !== studentId; })[0];
      if (dup) fail('อีเมลนี้ใช้กับนักเรียนคนอื่นแล้ว');
    }
    if (db_find('Students', 'studentId', studentId)) return db_update('Students', 'studentId', studentId, rec);
    return db_insert('Students', rec);
  });
}

// นำเข้าจากตาราง (วางจาก Excel/ชีต) : [{studentId,no,prefix,firstName,lastName,nickname,email, parentName,parentRelation,parentPhone}]
function t_studentsImport_(rows) {
  if (!Array.isArray(rows) || !rows.length) fail('ไม่มีข้อมูลให้นำเข้า');
  if (rows.length > 80) fail('นำเข้าได้ครั้งละไม่เกิน 80 คน');
  let added = 0, updated = 0;
  const errors = [];
  rows.forEach(function (r, i) {
    try {
      const existed = !!db_find('Students', 'studentId', String(r.studentId || '').replace(/\D/g, ''));
      const merged = Object.assign({}, existed ? db_find('Students', 'studentId', String(r.studentId).replace(/\D/g, '')) : {}, r);
      const s = t_studentSave_(merged);
      if (existed) updated++; else added++;
      if (r.parentName) {
        const hasParent = db_where('Parents', function (p) { return String(p.studentId) === String(s.studentId) && p.name === String(r.parentName).trim(); })[0];
        if (!hasParent) t_parentSave_({ studentId: s.studentId, name: r.parentName, relation: r.parentRelation, phone: r.parentPhone, isPrimary: true });
      }
    } catch (e) {
      errors.push('แถว ' + (i + 1) + ': ' + (e.userMessage || e.message));
    }
  });
  return { ok: true, added: added, updated: updated, errors: errors };
}

function t_studentRemove_(studentId) {
  return db_lock(function () {
    const r = db_update('Students', 'studentId', studentId, { status: 'moved', isRep: false, position: '' });
    if (!r) fail('ไม่พบนักเรียน');
    db_update('ParentAccess', 'studentId', studentId, { revokedAt: kc_iso() });
    auth_revokeWhere_(function (s) { return String(s.subject) === studentId && s.role !== 'teacher'; });
    return { ok: true };
  });
}

function t_parentSave_(p) {
  const studentId = String(p.studentId || '');
  if (!db_find('Students', 'studentId', studentId)) fail('ไม่พบนักเรียน');
  const rec = {
    parentId: p.parentId || kc_id('pa'), studentId: studentId,
    name: kc_txt(p.name, 100, 'ชื่อผู้ปกครอง', true), relation: kc_txt(p.relation, 30, 'ความเกี่ยวข้อง', false),
    phone: kc_txt(p.phone, 30, 'เบอร์โทร', false), lineId: kc_txt(p.lineId, 60, 'LINE ID', false),
    note: kc_txt(p.note, 200, 'หมายเหตุ', false), isPrimary: kc_true(p.isPrimary)
  };
  return db_lock(function () {
    if (p.parentId && db_find('Parents', 'parentId', p.parentId)) return db_update('Parents', 'parentId', p.parentId, rec);
    return db_insert('Parents', rec);
  });
}

// ─── วิชาและลิงก์ครูผู้สอน ──────────────────────────────────
function t_subjectsList_() {
  const term = kc_setting('term', '');
  const items = hw_list_(term);
  const subs = db_all('Submissions');
  const students = db_where('Students', function (s) { return String(s.status) !== 'moved'; }).length;
  const today = kc_today();
  const subjects = db_all('Subjects').filter(function (s) { return !(String(s.active).toLowerCase() === 'false'); }).map(function (s) {
    const mine = items.filter(function (h) { return h.subjectId === s.subjectId; });
    const pendingHw = mine.filter(function (h) { return h.status === 'pending'; }).length;
    const waiting = subs.filter(function (x) { return x.status === 'submitted' && mine.some(function (h) { return h.hwId === x.hwId; }); }).length;
    const overdue = mine.filter(function (h) { return h.status === 'confirmed' && String(h.dueDate).slice(0, 10) < today; })
      .reduce(function (n, h) { return n + Math.max(0, students - subs.filter(function (x) { return x.hwId === h.hwId; }).length); }, 0);
    return Object.assign(s, { pendingHw: pendingHw, waitingReview: waiting, overdueCount: overdue,
      linkOpenCount: Number(s.linkOpenCount || 0), hasLink: !!s.linkToken });
  });
  return { ok: true, subjects: subjects };
}

function t_subjectSave_(s) {
  const rec = {
    subjectId: s.subjectId || kc_id('sj'),
    code: kc_txt(s.code, 20, 'รหัสวิชา', true), name: kc_txt(s.name, 100, 'ชื่อวิชา', true),
    teacherName: kc_txt(s.teacherName, 100, 'ชื่อครูผู้สอน', false), room: kc_txt(s.room, 60, 'สถานที่เรียน', false),
    color: /^#[0-9a-fA-F]{6}$/.test(String(s.color || '')) ? s.color : '', active: s.active === false ? false : true
  };
  return db_lock(function () {
    if (s.subjectId && db_find('Subjects', 'subjectId', s.subjectId)) return db_update('Subjects', 'subjectId', s.subjectId, rec);
    return db_insert('Subjects', Object.assign(rec, { linkToken: kc_token('kt_'), linkIssuedAt: kc_iso(), linkOpenCount: 0 }));
  });
}

// ออกลิงก์ใหม่ (ลิงก์เดิมใช้ไม่ได้ทันที)
function t_subjectLinkIssue_(subjectId) {
  return db_lock(function () {
    const r = db_update('Subjects', 'subjectId', subjectId,
      { linkToken: kc_token('kt_'), linkIssuedAt: kc_iso(), linkSentAt: '', linkOpenedAt: '', linkOpenCount: 0 });
    if (!r) fail('ไม่พบวิชา');
    return { ok: true, subject: r };
  });
}

// ─── ตารางเรียน ─────────────────────────────────────────────
function t_timetableSave_(body) {
  const term = kc_term(body);
  const slots = Array.isArray(body.slots) ? body.slots : [];
  const subjectIds = {};
  db_all('Subjects').forEach(function (s) { subjectIds[s.subjectId] = true; });
  const rows = [];
  const seen = {};
  slots.forEach(function (s) {
    const day = Number(s.day), period = Number(s.period);
    if (!(day >= 1 && day <= 6) || !(period >= 0 && period <= 12)) fail('วันหรือคาบไม่ถูกต้อง');
    if (!s.subjectId) return;
    if (!subjectIds[s.subjectId]) fail('ไม่พบวิชาในตาราง');
    const k = day + '-' + period;
    if (seen[k]) fail('มีวิชาซ้ำในคาบเดียวกัน');
    seen[k] = true;
    rows.push({ term: term, day: day, period: period, subjectId: s.subjectId, room: kc_txt(s.room, 60, 'สถานที่เรียน', false) });
  });
  return db_lock(function () {
    db_delete('Timetable', function (r) { return String(r.term) === term; });
    db_insertMany('Timetable', rows);
    return { ok: true, saved: rows.length };
  });
}

function t_periodsSave_(periods) {
  const rows = periods.map(function (p) {
    const re = /^\d{2}:\d{2}$/;
    if (!re.test(String(p.start)) || !re.test(String(p.end))) fail('เวลาเริ่ม/สิ้นสุดต้องเป็นรูปแบบ 08:30');
    return { period: Number(p.period), start: String(p.start), end: String(p.end), label: kc_txt(p.label, 30, 'ชื่อคาบ', false) };
  });
  return db_lock(function () {
    db_delete('Periods', function () { return true; });
    db_insertMany('Periods', rows);
    return { ok: true };
  });
}

// ─── สมุดการบ้าน ────────────────────────────────────────────
function t_homeworkList_(body) {
  const term = kc_term(body);
  const subjects = hw_subjects_();
  const subs = db_all('Submissions');
  const signs = {};
  db_all('Signoffs').forEach(function (x) { signs[x.hwId] = x; });
  const total = db_where('Students', function (s) { return String(s.status) !== 'moved'; }).length;
  const items = hw_list_(term, { includeRejected: true, subjectId: body.subjectId || '' }).map(function (h) {
    const mine = subs.filter(function (x) { return x.hwId === h.hwId; });
    return Object.assign(hw_public_(h, subjects), {
      total: total,
      submitted: mine.length,
      confirmedCount: mine.filter(function (x) { return x.status === 'confirmed'; }).length,
      waitingReview: mine.filter(function (x) { return x.status === 'submitted'; }).length,
      signedBy: signs[h.hwId] ? signs[h.hwId].signerName : '', signedAt: signs[h.hwId] ? signs[h.hwId].signedAt : ''
    });
  });
  return { ok: true, term: term, homework: items, subjects: db_all('Subjects') };
}

function t_roster_(hwId) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  return { ok: true, homework: hw_public_(h, hw_subjects_()), roster: hw_roster_(hwId), signoff: db_find('Signoffs', 'hwId', hwId) };
}

// ── gas/Timetable.gs
// Timetable.gs — ตารางเรียน (1 ห้อง หลายภาคเรียน)

// day: 1 = จันทร์ ... 5 = ศุกร์ (6 = เสาร์ สำหรับโรงเรียนที่มีเรียนวันเสาร์)
function tt_dow_(dateStr) {
  const d = new Date(String(dateStr).slice(0, 10) + 'T12:00:00+07:00');
  const js = d.getUTCDay();          // 0 = อาทิตย์
  return js === 0 ? 7 : js;
}

function tt_get_(term, forTeacher) {
  const subjects = {};
  db_all('Subjects').forEach(function (s) {
    subjects[s.subjectId] = { subjectId: s.subjectId, code: s.code, name: s.name, teacherName: s.teacherName, room: s.room, color: s.color };
  });
  const periods = db_all('Periods').map(function (p) {
    return { period: Number(p.period), start: String(p.start), end: String(p.end), label: p.label || '' };
  }).sort(function (a, b) { return a.period - b.period; });
  const slots = db_where('Timetable', function (r) { return String(r.term) === term && subjects[r.subjectId]; }).map(function (r) {
    const s = subjects[r.subjectId];
    return { day: Number(r.day), period: Number(r.period), subjectId: r.subjectId, room: r.room || s.room || '' };
  });
  return { ok: true, term: term, periods: periods, subjects: Object.keys(subjects).map(function (k) { return subjects[k]; }), slots: slots };
}

// คาบเรียนของวันหนึ่ง พร้อมการบ้านที่บันทึกจากคาบนั้น
function tt_day_(term, date, studentId) {
  const tt = tt_get_(term, false);
  const dow = tt_dow_(date);
  const subjects = {};
  tt.subjects.forEach(function (s) { subjects[s.subjectId] = s; });
  const hwSubjects = hw_subjects_();
  const dayHw = db_where('Homework', function (h) { return String(h.term) === term && String(h.date).slice(0, 10) === date && h.status !== 'rejected'; });
  const subs = {};
  if (studentId) {
    db_where('Submissions', function (x) { return String(x.studentId) === String(studentId); }).forEach(function (x) { subs[x.hwId] = x; });
  }
  const today = kc_today();
  return tt.periods.map(function (p) {
    const slot = tt.slots.find(function (s) { return s.day === dow && s.period === p.period; });
    const s = slot ? subjects[slot.subjectId] : null;
    const hws = dayHw.filter(function (h) { return Number(h.period) === p.period && (!s || h.subjectId === s.subjectId); });
    return {
      period: p.period, start: p.start, end: p.end, label: p.label,
      subjectId: s ? s.subjectId : '', code: s ? s.code : '', name: s ? s.name : '', teacherName: s ? s.teacherName : '',
      room: slot ? slot.room : '', color: s ? s.color : '',
      recorded: hws.length > 0,
      homework: hws.filter(function (h) { return !kc_true(h.noHomework); }).map(function (h) {
        const st = studentId ? hw_studentState_(h, subs[h.hwId] || null, today) : null;
        return Object.assign(hw_public_(h, hwSubjects), st ? { state: st.key, stateLabel: st.label } : {});
      }),
      noHomework: hws.some(function (h) { return kc_true(h.noHomework); })
    };
  }).filter(function (p) { return p.subjectId; });
}

// ข้อมูลตัวอย่างของโหมดทดลอง (รันครั้งแรกที่เปิดเว็บในเครื่องนั้น)
// ชื่อทั้งหมดเป็นชื่อสมมุติ
function __demoSeed(DOMAIN, NOTE_JPG) {
  setup();
  db_update('Members', 'email', 'teacher@' + DOMAIN, { name: 'ครูวิทย์ ใจกว้าง' });
  db_update('Settings', 'key', 'schoolName', { value: 'โรงเรียนตัวอย่าง' });
  const T = handle({ action: 'login', idToken: 'gTeacher' }).token;
  const call = function (action, body) {
    DB_CACHE_ = {};
    const r = handle(Object.assign({ action: action, token: T }, body));
    if (!r.ok) throw new Error(action + ': ' + r.error);
    return r;
  };

  const subj = [
    ['ค31102', 'คณิตศาสตร์', 'ครูสมศรี ทองดี', 'ห้อง 412', '#2563eb'],
    ['ว30202', 'ฟิสิกส์', 'ครูอนุชา ใจดี', 'Lab 2', '#7c3aed'],
    ['ท31102', 'ภาษาไทย', 'ครูมาลัย ศรีสุข', 'ห้อง 405', '#db2777'],
    ['อ31102', 'ภาษาอังกฤษ', 'ครูเจนนิเฟอร์ ลี', 'ห้อง 301', '#0891b2'],
    ['ว30222', 'เคมี', 'ครูปิยะ วงศ์ทอง', 'Lab 1', '#059669'],
    ['ส31102', 'สังคมศึกษา', 'ครูวีระ บุญมา', 'ห้อง 408', '#d97706'],
    ['ว30242', 'ชีววิทยา', 'ครูกาญจนา แสงดี', 'Lab 3', '#16a34a'],
    ['พ31102', 'สุขศึกษาและพลศึกษา', 'ครูธนา แข็งแรง', 'โรงยิม', '#dc2626'],
    ['ง31102', 'วิทยาการคำนวณ', 'ครูภาคิน ดิจิทัล', 'ห้องคอม 2', '#4f46e5'],
    ['ศ31102', 'ศิลปะ', 'ครูนภา พู่กัน', 'ห้องศิลปะ', '#c026d3']
  ].map(function (a) {
    return call('subjectSave', { subject: { code: a[0], name: a[1], teacherName: a[2], room: a[3], color: a[4] } }).subject;
  });
  const by = function (code) { return subj.filter(function (s) { return s.code === code; })[0]; };

  // ตารางเรียน จ.–ศ. คาบ 1–7 (คาบ 4 พักกลางวัน)
  const week = {
    1: ['ค31102', 'ค31102', 'ท31102', '', 'ว30202', 'อ31102', 'ส31102'],
    2: ['อ31102', 'ว30222', 'ว30222', '', 'ค31102', 'ท31102', 'พ31102'],
    3: ['ว30242', 'ค31102', 'ง31102', '', 'ง31102', 'ส31102', 'อ31102'],
    4: ['ท31102', 'ว30202', 'ว30202', '', 'ค31102', 'ศ31102', 'ศ31102'],
    5: ['อ31102', 'ค31102', 'ว30242', '', 'ว30202', 'ส31102', 'ท31102']
  };
  const slots = [];
  Object.keys(week).forEach(function (d) {
    week[d].forEach(function (code, i) { if (code) slots.push({ day: Number(d), period: i + 1, subjectId: by(code).subjectId }); });
  });
  call('timetableSave', { slots: slots });

  const kids = [
    ['669012', 1, 'ด.ช.', 'กฤษดา', 'ใจดี', 'ต้น', 'ton', 'นางสุดา ใจดี', 'แม่', '081-234-5678'],
    ['669013', 2, 'ด.ญ.', 'กัญญาณัฐ', 'สุขสวัสดิ์', 'แพรว', 'praew', 'นายสมชาย สุขสวัสดิ์', 'พ่อ', '089-111-2233'],
    ['669014', 3, 'ด.ญ.', 'ชนนันท์', 'พงษ์ไพร', 'ปราง', 'prang', 'นายประเสริฐ พงษ์ไพร', 'ลุง', '094-382-2794'],
    ['669015', 4, 'ด.ช.', 'ณัฐวุฒิ', 'มีสุข', 'ภูมิ', 'poom', 'นางวันดี มีสุข', 'แม่', '086-555-0101'],
    ['669016', 5, 'ด.ญ.', 'ธนพร', 'แก้วมณี', 'มิ้นท์', 'mint', 'นางจันทร์เพ็ญ แก้วมณี', 'แม่', '082-777-8899'],
    ['669017', 6, 'ด.ช.', 'ปกรณ์', 'ศรีวงศ์', 'กาย', 'guy', 'นายปรีชา ศรีวงศ์', 'พ่อ', '087-123-4567'],
    ['669018', 7, 'ด.ญ.', 'พิมพ์ชนก', 'รุ่งเรือง', 'พิม', 'pim', 'นางอรุณี รุ่งเรือง', 'แม่', '083-222-3344'],
    ['669019', 8, 'ด.ช.', 'ภัทรพล', 'ทองคำ', 'บอส', 'boss', 'นายบุญมี ทองคำ', 'ปู่', '085-999-0000'],
    ['669020', 9, 'ด.ญ.', 'วรรณิดา', 'บุญเรือง', 'ฝ้าย', 'fai', 'นางสายใจ บุญเรือง', 'แม่', '084-444-5566'],
    ['669021', 10, 'ด.ช.', 'ศุภกร', 'นาคสวัสดิ์', 'เจ', 'jay', 'นายสมศักดิ์ นาคสวัสดิ์', 'พ่อ', '088-666-7788'],
    ['669022', 11, 'ด.ญ.', 'สุพิชญา', 'แสงทอง', 'ใบเตย', 'baitoey', 'นางพรทิพย์ แสงทอง', 'แม่', '081-888-9900'],
    ['669023', 12, 'ด.ช.', 'อนาวิล', 'ประเสริฐ', 'ปุณ', 'pun', 'นางลำดวน ประเสริฐ', 'ยาย', '089-000-1122']
  ];
  call('studentsImport', { rows: kids.map(function (k) {
    return { studentId: k[0], no: k[1], prefix: k[2], firstName: k[3], lastName: k[4], nickname: k[5], email: k[6] + '@' + DOMAIN,
      parentName: k[7], parentRelation: k[8], parentPhone: k[9] };
  }) });
  const pos = { '669012': 'head', '669013': 'deputy', '669015': 'secretary', '669016': 'treasurer', '669018': 'academic', '669019': 'discipline', '669020': 'activity', '669021': 'work' };
  Object.keys(pos).forEach(function (id) { db_update('Students', 'studentId', id, { position: pos[id] }); });
  db_update('Students', 'studentId', '669012', { phone: '090-123-4567', bloodGroup: 'O', travel: 'รถโรงเรียน' });
  db_update('Students', 'studentId', '669014', { phone: '091-234-5678', bloodGroup: 'B', health: 'แพ้กุ้ง', travel: 'ผู้ปกครองรับส่ง' });
  db_update('Parents', 'studentId', '669014', { lineId: 'prasert.p' });
  // รหัสผู้ปกครองของปราง (669014) = 123456 เพื่อให้ลองเข้าได้ทันที
  db_insert('ParentAccess', { studentId: '669014', codeHash: kc_hash('669014:123456'), issuedAt: kc_iso(), revokedAt: '', lastLoginAt: '', loginCount: 0 });

  // วันเรียนย้อนหลัง 6 วัน (ไม่นับเสาร์อาทิตย์) และวันนี้ถ้าเป็นวันเรียน
  const today = kc_today();
  const days = [];
  let d = new Date(today + 'T12:00:00Z');
  while (days.length < 6) {
    d.setUTCDate(d.getUTCDate() - 1);
    const g = d.getUTCDay();
    if (g !== 0 && g !== 6) days.unshift(d.toISOString().slice(0, 10));
  }
  const plus = function (iso, n) { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const firstPeriod = function (date, code) {
    const dow = tt_dow_(date), row = week[dow] || [];
    const i = row.indexOf(code);
    return i < 0 ? '' : i + 1;
  };
  const work = [
    [0, 'ค31102', 'แบบฝึกหัด 2.1 เซต', 'ข้อ 1–10 หน้า 32', 2],
    [0, 'ท31102', 'สรุปเรื่องนิราศภูเขาทอง', 'เขียนสรุปครึ่งหน้า A4', 3],
    [1, 'ว30222', 'รายงานการทดลองที่ 3', 'ส่งเป็นกลุ่ม แนบรูปผลการทดลอง', 4],
    [2, 'ง31102', 'ผังงานโปรแกรมคิดเกรด', 'วาดผังงานลงสมุด', 2],
    [3, 'ว30202', 'โจทย์การเคลื่อนที่แนวตรง', 'ข้อ 1–8 ชีตที่แจก', 1],
    [4, 'อ31102', 'Vocabulary Unit 5', 'แต่งประโยค 10 คำ', 3],
    [5, 'ค31102', 'แบบฝึกหัด 2.3', 'ข้อ 1–15 หน้า 48', 3]
  ];
  const hw = work.map(function (w) {
    const date = days[w[0]];
    return call('homeworkSave', { subjectId: by(w[1]).subjectId, date: date, period: firstPeriod(date, w[1]), title: w[2], detail: w[3], dueDate: plus(date, w[4]) }).homework;
  });
  // หัวหน้าห้องบันทึกการบ้านของวันล่าสุด รอครูยืนยัน
  DB_CACHE_ = {};
  const ton = handle({ action: 'login', idToken: 'gTon' }).token;
  const last = days[5];
  const repP = firstPeriod(last, 'ส31102') || 1;
  handle({ action: 'repSave', token: ton, subjectId: by('ส31102').subjectId, date: last, period: repP, title: 'ใบงานภูมิศาสตร์ประเทศไทย', detail: 'ทำใบงานหน้า 1–2', dueDate: plus(last, 3) });

  // การส่งงาน: ส่วนใหญ่ส่งแล้ว บางคนค้าง บางคนถูกส่งกลับ
  const img = [{ name: 'note.jpg', dataUrl: 'data:image/jpeg;base64,' + NOTE_JPG }];
  const ids = kids.map(function (k) { return k[0]; });
  hw.forEach(function (h, hi) {
    ids.forEach(function (sid, si) {
      const r = (hi * 7 + si * 5) % 11;
      if (r === 0 || (hi >= 5 && r < 4)) return;               // ยังไม่ส่ง
      const file = si % 4 === 0 && hi >= 4;                     // แนบรูปเฉพาะบางชิ้น ประหยัดพื้นที่เครื่อง
      DB_CACHE_ = {};
      const sub = hw_submit_(sid, { hwId: h.hwId, method: file ? 'photo' : 'inperson', files: file ? img : [], note: '' });
      // ให้ดูเหมือนส่งตอนเย็นหลังวันที่สั่ง (ไม่ใช่ส่งช้าทั้งหมด)
      const at = plus(h.date, 1 + (si % 2));
      if (at <= today && (r > 2 || at <= h.dueDate)) db_update('Submissions', 'subId', sub.subId, { submittedAt: at + 'T19:' + String(10 + si * 3).slice(-2) + ':00' });
      if (hi <= 3 && r !== 1) hw_review_(h.hwId, sid, 'confirm', '', { kind: 'subject', subjectId: h.subjectId, name: 'ครูผู้สอน' });
      if (r === 1 && hi <= 4) hw_review_(h.hwId, sid, 'return', 'ทำไม่ครบ ข้อ 6–10 ยังไม่ได้ทำ', { kind: 'subject', subjectId: h.subjectId, name: 'ครูผู้สอน' });
    });
  });
  db_update('Subjects', 'subjectId', by('ค31102').subjectId, { linkSentAt: kc_iso(), linkOpenedAt: kc_iso(), linkOpenCount: 3 });
  db_update('Subjects', 'subjectId', by('ว30202').subjectId, { linkSentAt: kc_iso() });

  // ── เงินห้อง เงินออม และงานประจำตำแหน่ง ──
  const fund = call('moneyItemSave', { item: { name: 'เงินห้อง', amount: 20, kind: 'monthly', dest: 'fund' } }).item;
  const trip = call('moneyItemSave', { item: { name: 'ค่าทัศนศึกษา', amount: 300, kind: 'once', dest: 'forward', allowPartial: true } }).item;
  call('moneyItemSave', { item: { name: 'ค่าถ่ายเอกสารกลางภาค', amount: 15, kind: 'once', dest: 'fund' } });
  DB_CACHE_ = {};
  const mint = handle({ action: 'login', idToken: 'gMint' }).token;
  const treas = function (action, body) { DB_CACHE_ = {}; const r = handle(Object.assign({ action: action, token: mint }, body)); if (!r.ok) throw new Error(action + ': ' + r.error); return r; };
  const r1 = call('moneyRoundOpen', { date: plus(today, -7), items: [{ itemId: fund.itemId }, { itemId: trip.itemId }] }).round;
  const sv1 = [50, 20, 30, 50, 0, 100, 20, 50, 30, 0, 20, 50];
  const e1 = [];
  ids.forEach(function (sid, i) {
    if (sv1[i]) e1.push({ itemId: 'savings', studentId: sid, amount: sv1[i] });
    if (i !== 3 && i !== 8) e1.push({ itemId: fund.itemId, studentId: sid, amount: 20 });
    if (i % 3 === 0) e1.push({ itemId: trip.itemId, studentId: sid, amount: i % 2 ? 300 : 100 });
  });
  treas('cPay', { roundId: r1.roundId, entries: e1 });
  const sum1 = sv1.reduce(function (a, b) { return a + b; }, 0);
  treas('cClose', { roundId: r1.roundId, depositAmount: sum1, depositDate: plus(today, -6), slips: img });
  call('moneyReview', { roundId: r1.roundId, decision: 'approve', note: 'ตรงกับสมุดบัญชี' });
  const r2 = call('moneyRoundOpen', { date: today, items: [{ itemId: fund.itemId }, { itemId: trip.itemId }] }).round;
  treas('cPay', { roundId: r2.roundId, entries: [
    { itemId: 'savings', studentId: '669012', amount: 50 }, { itemId: 'savings', studentId: '669013', amount: 20 },
    { itemId: 'savings', studentId: '669014', amount: 20 }, { itemId: fund.itemId, studentId: '669012', amount: 20 },
    { itemId: fund.itemId, studentId: '669014', amount: 20 }, { itemId: trip.itemId, studentId: '669012', amount: 200 }
  ] });

  const duty = function (d) { return call('dutySave', { duty: d }).duty; };
  const allDays = [1, 2, 3, 4, 5];
  const dCount = duty({ title: 'นับเงินห้องและสรุปยอด', position: 'treasurer', freq: 'weekly', days: [5], kind: 'number', note: 'นับเงินสดที่เก็บได้ในสัปดาห์นี้' });
  const dClean = duty({ title: 'ตรวจความสะอาดห้องก่อนกลับบ้าน', position: 'work', freq: 'daily', days: allDays, kind: 'photo', dueTime: '15:30' });
  const dLate = duty({ title: 'บันทึกคนมาสาย', position: 'discipline', freq: 'daily', days: allDays, kind: 'text', dueTime: '08:30' });
  duty({ title: 'เตรียมกิจกรรมโฮมรูม', position: 'activity', freq: 'weekly', days: [1], kind: 'check' });
  duty({ title: 'สรุปการบ้านที่ค้างส่ง', position: 'academic', freq: 'weekly', days: [5], kind: 'text' });
  DB_CACHE_ = {};
  [['gMint', dCount, { value: '1240', note: 'นับรวมแล้วตรงกับสมุด' }]].forEach(function (x) {
    DB_CACHE_ = {}; const t = handle({ action: 'login', idToken: x[0] }).token;
    handle(Object.assign({ action: 'sDutyReport', token: t, dutyId: x[1].dutyId }, x[2]));
  });
  const jay = handle({ action: 'login', idToken: 'gJay' }).token;
  const boss = handle({ action: 'login', idToken: 'gBoss' }).token;
  DB_CACHE_ = {};
  handle({ action: 'sDutyReport', token: jay, dutyId: dClean.dutyId, note: 'กวาดห้องและเช็ดกระดานแล้ว', photos: img });
  handle({ action: 'sDutyReport', token: boss, dutyId: dLate.dutyId, note: 'วันนี้ไม่มีคนมาสาย' });
  // ไม่ให้ session ที่ใช้สร้างข้อมูลค้างอยู่
  db_delete('Sessions', function () { return true; });
}

return {
  handle: function (b) { DB_CACHE_ = {}; return handle(b); },
  seed: function () { __demoSeed(DOMAIN, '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'); }
};
})(G, DOMAIN);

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
