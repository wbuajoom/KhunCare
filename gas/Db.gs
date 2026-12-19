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
