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
