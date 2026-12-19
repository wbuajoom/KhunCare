// คุณแคร์ — หลังบ้าน (Google Apps Script + Google Sheets)
// ระบบดูแลห้องเรียนสำหรับครูที่ปรึกษา 1 ห้อง: นักเรียน ผู้ปกครอง ตารางเรียน สมุดการบ้าน ลิงก์ครูผู้สอน
//
// วิธีติดตั้งอยู่ใน README.md ของ repo
// ค่าที่ต้องตั้งก่อน Deploy มี 3 ค่าด้านล่างนี้

const SPREADSHEET_ID = 'ใส่-ID-ของ-Google-Sheet';           // จาก URL ของชีต .../d/<ID>/edit
const GOOGLE_CLIENT_ID = 'ใส่-OAuth-Client-ID.apps.googleusercontent.com';
const SCHOOL_EMAIL_DOMAINS = ['bp-school.ac.th'];             // อีเมลนักเรียนที่ยอมให้เข้าระบบด้วย Google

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
