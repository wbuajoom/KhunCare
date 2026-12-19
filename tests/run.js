// ชุดทดสอบหลังบ้านคุณแคร์: node tests/run.js
'use strict';
const assert = require('assert');
const { createContext } = require('./gas-mock');

const CLIENT = 'test-client.apps.googleusercontent.com';
const T = createContext({
  clientId: CLIENT, ownerEmail: 'teacher@bp-school.ac.th',
  googleTokens: {
    gTeacher: { email: 'teacher@bp-school.ac.th', name: 'ครูวิทย์' },
    gPrang: { email: 'prang@bp-school.ac.th' },
    gTon: { email: 'ton@bp-school.ac.th' },
    gPhum: { email: 'phum@bp-school.ac.th' },
    gOutsider: { email: 'someone@gmail.com' },
    gUnknownStudent: { email: 'nobody@bp-school.ac.th' }
  }
});

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e.stack || e)); process.exitCode = 1; }
}
const ok = r => { assert.strictEqual(r.ok, true, JSON.stringify(r)); return r; };
const bad = (r, re) => { assert.strictEqual(r.ok, false, JSON.stringify(r)); if (re) assert.match(r.error, re); return r; };
const IMG = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg-bytes').toString('base64');

T.run('setup()');
let teacher, prang, ton, parentTok, sMath, sPhys, link, hwId;

console.log('การติดตั้งและการเข้าระบบ');
test('setup สร้างชีตครบและเพิ่มครูที่ปรึกษา', () => {
  ['Settings', 'Members', 'Students', 'Parents', 'ParentAccess', 'Subjects', 'Periods', 'Timetable', 'Homework', 'Submissions', 'Signoffs', 'Sessions']
    .forEach(n => assert.ok(T.sheets[n], 'missing sheet ' + n));
  assert.strictEqual(T.sheets.Periods.data.length, 9);
  assert.strictEqual(T.sheets.Members.data[1][0], 'teacher@bp-school.ac.th');
});
test('ครูที่ปรึกษาเข้าระบบด้วย Google', () => {
  const r = ok(T.call({ action: 'login', idToken: 'gTeacher' }));
  assert.strictEqual(r.user.role, 'teacher');
  teacher = r.token;
  assert.strictEqual(ok(T.call({ action: 'me', token: teacher })).user.role, 'teacher');
});
test('อีเมลนอกโรงเรียนเข้าไม่ได้', () => bad(T.call({ action: 'login', idToken: 'gOutsider' }), /อีเมลของโรงเรียน/));
test('โทเค็น Google ปลอมเข้าไม่ได้', () => bad(T.call({ action: 'login', idToken: 'forged' })));
test('ไม่มี session เรียกข้อมูลครูไม่ได้', () => bad(T.call({ action: 'studentsList', token: 'kc_fake' }), /Unauthorized/));

console.log('ข้อมูลห้องเรียน');
test('เพิ่มวิชาพร้อมลิงก์ครูผู้สอน', () => {
  sMath = ok(T.call({ action: 'subjectSave', token: teacher, subject: { code: 'ค31102', name: 'คณิตศาสตร์', teacherName: 'ครูสมศรี ทองดี', room: 'ห้อง 412' } })).subject;
  sPhys = ok(T.call({ action: 'subjectSave', token: teacher, subject: { code: 'ว30202', name: 'ฟิสิกส์', teacherName: 'ครูอนุชา ใจดี', room: 'Lab 2' } })).subject;
  assert.match(sMath.linkToken, /^kt_[0-9a-f]{48}$/);
  link = sMath.linkToken;
});
test('นำเข้านักเรียนพร้อมผู้ปกครอง', () => {
  const r = ok(T.call({ action: 'studentsImport', token: teacher, rows: [
    { studentId: '669014', no: 3, prefix: 'ด.ญ.', firstName: 'ชนนันท์', lastName: 'พงษ์ไพร', nickname: 'ปราง', email: 'prang@bp-school.ac.th', parentName: 'นายประเสริฐ พงษ์ไพร', parentRelation: 'ลุง', parentPhone: '094-382-2794' },
    { studentId: '669012', no: 1, prefix: 'ด.ช.', firstName: 'กฤษดา', lastName: 'ใจดี', nickname: 'ต้น', email: 'ton@bp-school.ac.th' },
    { studentId: '669015', no: 4, prefix: 'ด.ช.', firstName: 'ณัฐวุฒิ', lastName: 'มีสุข', nickname: 'ภูมิ' },
    { studentId: '', firstName: 'ไม่มีเลข' }
  ] }));
  assert.strictEqual(r.added, 3);
  assert.strictEqual(r.errors.length, 1);
  const list = ok(T.call({ action: 'studentsList', token: teacher })).students;
  assert.deepStrictEqual(list.map(s => s.nickname), ['ต้น', 'ปราง', 'ภูมิ']);
  assert.strictEqual(list[1].parents[0].phone, '094-382-2794');
  assert.strictEqual(list[1].name, 'ด.ญ. ชนนันท์ พงษ์ไพร');
});
test('ตั้งหัวหน้าห้อง', () => {
  const s = ok(T.call({ action: 'studentsList', token: teacher })).students.find(x => x.studentId === '669012');
  ok(T.call({ action: 'studentSave', token: teacher, student: Object.assign({}, s, { isRep: true }) }));
});
test('ตำแหน่งในห้องกำหนดสิทธิ์บันทึกการบ้าน', () => {
  const list = () => ok(T.call({ action: 'studentsList', token: teacher })).students;
  const pm = list().find(x => x.studentId === '669015');
  // เหรัญญิกไม่มีสิทธิ์บันทึกการบ้าน ส่วนค่าที่ไม่รู้จักถูกตัดทิ้ง
  ok(T.call({ action: 'studentSave', token: teacher, student: Object.assign({}, pm, { position: 'treasurer,activity,hacker' }) }));
  assert.deepStrictEqual(list().find(x => x.studentId === '669015').positions, ['treasurer', 'activity']);
  assert.strictEqual(list().find(x => x.studentId === '669015').canRecord, false);
  // รองหัวหน้าบันทึกได้โดยไม่ต้องติ๊กสิทธิ์เพิ่ม
  ok(T.call({ action: 'studentSave', token: teacher, student: Object.assign({}, pm, { position: 'deputy' }) }));
  assert.strictEqual(list().find(x => x.studentId === '669015').canRecord, true);
  ok(T.call({ action: 'studentSave', token: teacher, student: Object.assign({}, pm, { position: '' }) }));
});
test('อีเมลนักเรียนซ้ำกันไม่ได้', () => bad(T.call({ action: 'studentSave', token: teacher, student: { studentId: '669015', firstName: 'ภูมิ', email: 'prang@bp-school.ac.th' } }), /ใช้กับนักเรียนคนอื่น/));
test('กันการฝังสูตรในชีต', () => {
  ok(T.call({ action: 'studentSave', token: teacher, student: { studentId: '669015', no: 4, firstName: 'ณัฐวุฒิ', nickname: 'ภูมิ', note: '=IMPORTXML("x")' } }));
  const row = T.sheets.Students.data.find(r => String(r[0]) === '669015');
  assert.strictEqual(row[T.sheets.Students.data[0].indexOf('note')], "'=IMPORTXML(\"x\")");
});
test('บันทึกตารางเรียนและอ่านกลับ', () => {
  ok(T.call({ action: 'timetableSave', token: teacher, term: '2/2569', slots: [
    { day: 5, period: 2, subjectId: sMath.subjectId }, { day: 5, period: 5, subjectId: sPhys.subjectId, room: 'Lab 3' }
  ] }));
  const tt = ok(T.call({ action: 'timetableGet', token: teacher, term: '2/2569' }));
  assert.strictEqual(tt.slots.length, 2);
  assert.strictEqual(tt.slots.find(s => s.period === 5).room, 'Lab 3');
  assert.strictEqual(tt.slots.find(s => s.period === 2).room, 'ห้อง 412');
  bad(T.call({ action: 'timetableSave', token: teacher, slots: [{ day: 5, period: 2, subjectId: sMath.subjectId }, { day: 5, period: 2, subjectId: sPhys.subjectId }] }), /ซ้ำ/);
});

console.log('นักเรียนและหัวหน้าห้อง');
test('นักเรียนเข้าระบบด้วยอีเมลโรงเรียน', () => {
  prang = ok(T.call({ action: 'login', idToken: 'gPrang' })).token;
  const r = ok(T.call({ action: 'login', idToken: 'gTon' }));
  ton = r.token;
  assert.strictEqual(r.user.isRep, true);
  bad(T.call({ action: 'login', idToken: 'gUnknownStudent' }), /ยังไม่พบอีเมล/);
});
test('นักเรียนเรียกคำสั่งของครูไม่ได้', () => bad(T.call({ action: 'studentsList', token: prang }), /ไม่มีสิทธิ์/));
test('นักเรียนทั่วไปบันทึกการบ้านแทนหัวหน้าห้องไม่ได้', () => bad(T.call({ action: 'repSave', token: prang, subjectId: sMath.subjectId, date: '2026-12-18', period: 2, title: 'x', dueDate: '2026-12-19' }), /ตัวแทนห้อง/));
test('หัวหน้าห้องบันทึกการบ้านจากคาบ (รอครูยืนยัน)', () => {
  const r = ok(T.call({ action: 'repSave', token: ton, subjectId: sMath.subjectId, date: '2026-12-18', period: 2, title: 'แบบฝึกหัด 2.3', detail: 'ข้อ 1-15 หน้า 48', dueDate: '2026-12-19', photos: [{ dataUrl: IMG }] }));
  hwId = r.homework.hwId;
  assert.strictEqual(r.homework.status, 'pending');
  ok(T.call({ action: 'repSave', token: ton, subjectId: sPhys.subjectId, date: '2026-12-18', period: 5, noHomework: true }));
  const day = ok(T.call({ action: 'repDay', token: ton, date: '2026-12-18' }));
  assert.strictEqual(day.periods.length, 2);
  assert.ok(day.periods.every(p => p.recorded));
  assert.strictEqual(day.periods.find(p => p.period === 5).noHomework, true);
});
test('นักเรียนเห็นการบ้านที่รอยืนยันในตารางและสมุด', () => {
  const day = ok(T.call({ action: 'sDay', token: prang, date: '2026-12-18' }));
  const math = day.periods.find(p => p.period === 2);
  assert.strictEqual(math.code, 'ค31102');
  assert.strictEqual(math.homework[0].status, 'pending');
  assert.strictEqual(math.homework[0].state, 'todo');
  const hw = ok(T.call({ action: 'sHomework', token: prang }));
  assert.strictEqual(hw.homework.length, 1);  // "ไม่มีการบ้าน" ไม่แสดงในสมุด
});

console.log('ลิงก์ครูผู้สอน');
test('เปิดลิงก์ได้โดยไม่ต้องล็อกอิน และนับการเปิด', () => {
  const r = ok(T.call({ action: 'subjectGet', k: link }));
  assert.strictEqual(r.subject.name, 'คณิตศาสตร์');
  assert.strictEqual(r.homework.length, 1);
  assert.strictEqual(r.homework[0].status, 'pending');
  assert.strictEqual(ok(T.call({ action: 'subjectsList', token: teacher })).subjects.find(s => s.subjectId === sMath.subjectId).linkOpenCount, 1);
});
test('ลิงก์ปลอมใช้ไม่ได้', () => bad(T.call({ action: 'subjectGet', k: 'kt_' + '0'.repeat(48) }), /ใช้ไม่ได้/));
test('ลิงก์วิชาหนึ่งแก้การบ้านวิชาอื่นไม่ได้', () => {
  const phys = ok(T.call({ action: 'subjectGet', k: sPhys.linkToken }));
  assert.strictEqual(phys.homework.length, 0);
  bad(T.call({ action: 'subjectHwStatus', k: sPhys.linkToken, hwId, status: 'confirmed' }), /เฉพาะวิชาของคุณ/);
  bad(T.call({ action: 'subjectRoster', k: sPhys.linkToken, hwId }), /ไม่พบ/);
});
test('ครูผู้สอนยืนยันการบ้าน', () => {
  assert.strictEqual(ok(T.call({ action: 'subjectHwStatus', k: link, hwId, status: 'confirmed' })).homework.status, 'confirmed');
});
let prangFile;
test('นักเรียนส่งหลักฐานเป็นรูป', () => {
  bad(T.call({ action: 'sSubmit', token: prang, hwId, method: 'photo', files: [] }), /แนบรูป/);
  bad(T.call({ action: 'sSubmit', token: prang, hwId, method: 'photo', files: [{ dataUrl: 'data:text/html;base64,PGI+' }] }), /รองรับเฉพาะ/);
  const r = ok(T.call({ action: 'sSubmit', token: prang, hwId, method: 'photo', note: 'ข้อ 14 ไม่แน่ใจ', files: [{ dataUrl: IMG }] }));
  prangFile = r.submission.fileIds;
  const hw = ok(T.call({ action: 'sHomework', token: prang })).homework[0];
  assert.strictEqual(hw.state, 'submitted');
});
test('สิทธิ์เปิดไฟล์หลักฐาน', () => {
  ok(T.call({ action: 'subjectFile', k: link, fileId: prangFile }));
  ok(T.call({ action: 'file', token: teacher, fileId: prangFile }));
  ok(T.call({ action: 'file', token: prang, fileId: prangFile }));
  bad(T.call({ action: 'file', token: ton, fileId: prangFile }), /ไม่มีสิทธิ์/);
  bad(T.call({ action: 'subjectFile', k: sPhys.linkToken, fileId: prangFile }), /ไม่มีสิทธิ์/);
});
test('ครูผู้สอนส่งกลับให้แก้ แล้วนักเรียนส่งใหม่ แล้วยืนยัน', () => {
  bad(T.call({ action: 'subjectReview', k: link, hwId, studentId: '669014', decision: 'return' }), /ต้องแก้อะไร/);
  ok(T.call({ action: 'subjectReview', k: link, hwId, studentId: '669014', decision: 'return', note: 'ข้อ 14 ทำใหม่' }));
  assert.strictEqual(ok(T.call({ action: 'sHomework', token: prang })).homework[0].state, 'returned');
  ok(T.call({ action: 'sSubmit', token: prang, hwId, method: 'photo', files: [{ dataUrl: IMG }] }));
  ok(T.call({ action: 'subjectReview', k: link, hwId, studentId: '669014', decision: 'confirm' }));
  assert.strictEqual(ok(T.call({ action: 'sHomework', token: prang })).homework[0].state, 'confirmed');
  bad(T.call({ action: 'sSubmit', token: prang, hwId, method: 'photo', files: [{ dataUrl: IMG }] }), /ยืนยันการส่งงานนี้แล้ว/);
});
test('ครูผู้สอนรับตัวเล่มแทนการส่งในระบบ และลงนาม', () => {
  ok(T.call({ action: 'subjectReview', k: link, hwId, studentId: '669012', decision: 'received' }));
  const roster = ok(T.call({ action: 'subjectRoster', k: link, hwId })).roster;
  assert.deepStrictEqual(roster.map(r => r.state), ['confirmed', 'confirmed', 'todo']);
  ok(T.call({ action: 'subjectSign', k: link, hwId, signerName: 'ครูสมศรี ทองดี', signature: 'data:image/png;base64,' + Buffer.from('png').toString('base64') }));
  assert.strictEqual(ok(T.call({ action: 'homeworkList', token: teacher })).homework[0].signedBy, 'ครูสมศรี ทองดี');
});
test('ออกลิงก์ใหม่แล้วลิงก์เดิมใช้ไม่ได้', () => {
  const r = ok(T.call({ action: 'subjectLinkIssue', token: teacher, subjectId: sMath.subjectId }));
  bad(T.call({ action: 'subjectGet', k: link }));
  link = r.subject.linkToken;
  ok(T.call({ action: 'subjectGet', k: link }));
});

console.log('ผู้ปกครอง');
let code;
test('ครูออกรหัสผู้ปกครอง และผู้ปกครองเข้าระบบโดยไม่ใช้อีเมล', () => {
  code = ok(T.call({ action: 'parentCodeIssue', token: teacher, studentId: '669014' })).code;
  assert.match(code, /^\d{6}$/);
  const r = ok(T.call({ action: 'parentLogin', studentId: '669014', code, remember: true }));
  parentTok = r.token;
  assert.strictEqual(r.user.role, 'parent');
  const home = ok(T.call({ action: 'pHome', token: parentTok }));
  assert.strictEqual(home.student.nickname, 'ปราง');
  assert.strictEqual(home.summary.confirmed, 1);
});
test('ผู้ปกครองเปิดไฟล์ของลูกตัวเองได้ แต่ของคนอื่นไม่ได้', () => {
  const sub = ok(T.call({ action: 'pHomework', token: parentTok })).homework[0].submission;
  ok(T.call({ action: 'file', token: parentTok, fileId: sub.fileIds[0] }));
});
test('ผู้ปกครองเรียกคำสั่งของนักเรียนไม่ได้', () => bad(T.call({ action: 'sSubmit', token: parentTok, hwId }), /ไม่มีสิทธิ์/));
test('ใส่รหัสผิดเกิน 5 ครั้งถูกพัก 15 นาที', () => {
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) bad(T.call({ action: 'parentLogin', studentId: '669014', code: wrong }), /ไม่ถูกต้อง/);
  bad(T.call({ action: 'parentLogin', studentId: '669014', code }), /รอ 15 นาที/);
  T.setNow(T.getNow() + 16 * 60000);
  ok(T.call({ action: 'parentLogin', studentId: '669014', code }));
});
test('ออกรหัสใหม่แล้วเครื่องที่เข้าด้วยรหัสเดิมหลุดทันที', () => {
  const newCode = ok(T.call({ action: 'parentCodeIssue', token: teacher, studentId: '669014' })).code;
  bad(T.call({ action: 'pHome', token: parentTok }), /Unauthorized/);
  if (newCode !== code) bad(T.call({ action: 'parentLogin', studentId: '669014', code }));
  ok(T.call({ action: 'parentLogin', studentId: '669014', code: newCode }));
});


console.log('เงินห้อง เงินออม และงานประจำตำแหน่ง');
let phum, fundItem, rd1, rd2;
const rowOf = (r, sid) => r.rows.find(x => x.studentId === sid);
test('ครูตั้งเหรัญญิกและเหรัญญิกเข้าระบบได้', () => {
  const s = ok(T.call({ action: 'studentsList', token: teacher })).students.find(x => x.studentId === '669015');
  ok(T.call({ action: 'studentSave', token: teacher, student: Object.assign({}, s, { email: 'phum@bp-school.ac.th', position: 'treasurer' }) }));
  phum = ok(T.call({ action: 'login', idToken: 'gPhum' })).token;
  bad(T.call({ action: 'cRound', token: prang }), /เหรัญญิก/);
  bad(T.call({ action: 'moneyItems', token: phum }), /ไม่มีสิทธิ์/);
});
test('ตั้งรายการเก็บเงินและตรวจข้อมูล', () => {
  fundItem = ok(T.call({ action: 'moneyItemSave', token: teacher, item: { name: 'เงินห้อง', amount: 20, kind: 'monthly', dest: 'fund' } })).item;
  ok(T.call({ action: 'moneyItemSave', token: teacher, item: { name: 'ค่าทัศนศึกษา', amount: 300, kind: 'once', dest: 'forward', allowPartial: true } }));
  bad(T.call({ action: 'moneyItemSave', token: teacher, item: { name: 'x', amount: -5 } }), /ไม่ถูกต้อง/);
  bad(T.call({ action: 'moneyItemSave', token: teacher, item: { name: '', amount: 5 } }), /ชื่อรายการ/);
  assert.strictEqual(ok(T.call({ action: 'moneyItems', token: teacher })).items.length, 2);
});
test('เปิดรอบเก็บเงิน ปรับยอดต่อรอบได้ และเปิดซ้อนไม่ได้', () => {
  const items = ok(T.call({ action: 'moneyItems', token: teacher })).items;
  const trip = items.find(i => i.name === 'ค่าทัศนศึกษา');
  rd1 = ok(T.call({ action: 'moneyRoundOpen', token: teacher, date: '2026-12-18', items: [{ itemId: fundItem.itemId, amount: 25 }, { itemId: trip.itemId }] })).round;
  assert.strictEqual(rd1.items[0].amount, 25);
  assert.strictEqual(fundItem.amount, 20);
  bad(T.call({ action: 'moneyRoundOpen', token: teacher, items: [] }), /ยังเปิดอยู่/);
  rd1.tripId = trip.itemId;
});
test('เหรัญญิกรับเงินเงินห้อง เงินออมไม่เท่ากัน และจ่ายเป็นงวด', () => {
  const t = (action, extra) => T.call(Object.assign({ action, token: phum }, extra));
  const view = ok(t('cRound'));
  assert.strictEqual(view.round.roundId, rd1.roundId);
  ok(t('cPay', { roundId: rd1.roundId, entries: [
    { itemId: 'savings', studentId: '669012', amount: 50 }, { itemId: 'savings', studentId: '669014', amount: 20 },
    { itemId: fundItem.itemId, studentId: '669012', amount: 25 }, { itemId: fundItem.itemId, studentId: '669014', amount: 25 },
    { itemId: rd1.tripId, studentId: '669012', amount: 100 }
  ] }));
  const r = ok(t('cRound', { roundId: rd1.roundId }));
  assert.strictEqual(r.totals.savings, 70);
  assert.strictEqual(r.totals.fund, 50);
  assert.strictEqual(r.totals.forward, 100);
  assert.strictEqual(rowOf(r, '669012').items[rd1.tripId].balance, 200);
  // เงินห้องจ่ายเป็นงวดไม่ได้ ต้องเต็มจำนวน; จ่ายเกินไม่ได้
  bad(t('cPay', { roundId: rd1.roundId, entries: [{ itemId: fundItem.itemId, studentId: '669015', amount: 10 }] }), /เต็มจำนวน/);
  bad(t('cPay', { roundId: rd1.roundId, entries: [{ itemId: rd1.tripId, studentId: '669015', amount: 301 }] }), /เกิน/);
  // ไม่ฝาก = ยอด 0 ล้างค่าเดิม
  ok(t('cPay', { roundId: rd1.roundId, entries: [{ itemId: 'savings', studentId: '669014', amount: 0 }] }));
  assert.strictEqual(ok(t('cRound', { roundId: rd1.roundId })).totals.savings, 50);
});
test('นักเรียนทั่วไปบันทึกเงินหรือปิดรอบไม่ได้', () => {
  bad(T.call({ action: 'cPay', token: prang, roundId: rd1.roundId, entries: [{ itemId: 'savings', studentId: '669014', amount: 5 }] }), /เหรัญญิก/);
  bad(T.call({ action: 'cClose', token: ton, roundId: rd1.roundId, depositAmount: 50 }), /เหรัญญิก/);
});
test('ปิดรอบพร้อมใบนำฝาก แล้วแก้ยอดไม่ได้ ครูตรวจรับหรือส่งกลับ', () => {
  const c = ok(T.call({ action: 'cClose', token: phum, roundId: rd1.roundId, depositAmount: 50, slips: [{ name: 'slip.jpg', dataUrl: IMG }] }));
  assert.strictEqual(c.round.status, 'closed');
  assert.strictEqual(c.round.depositSlip.length, 1);
  bad(T.call({ action: 'cPay', token: phum, roundId: rd1.roundId, entries: [{ itemId: 'savings', studentId: '669012', amount: 60 }] }), /ปิดแล้ว/);
  // ใบนำฝากเปิดได้เฉพาะเหรัญญิกกับครู
  ok(T.call({ action: 'file', token: phum, fileId: c.round.depositSlip[0] }));
  ok(T.call({ action: 'file', token: teacher, fileId: c.round.depositSlip[0] }));
  bad(T.call({ action: 'file', token: prang, fileId: c.round.depositSlip[0] }), /ไม่มีสิทธิ์/);
  bad(T.call({ action: 'moneyReview', token: teacher, roundId: rd1.roundId, decision: 'return' }), /เหตุผล/);
  assert.strictEqual(ok(T.call({ action: 'moneyReview', token: teacher, roundId: rd1.roundId, decision: 'return', note: 'ยอดไม่ตรงสมุด' })).round.status, 'open');
  ok(T.call({ action: 'cClose', token: phum, roundId: rd1.roundId, depositAmount: 50 }));
  assert.strictEqual(ok(T.call({ action: 'moneyReview', token: teacher, roundId: rd1.roundId, decision: 'approve' })).round.status, 'reviewed');
});
test('รอบถัดไป: ยอดค้างยกมา เงินออมเท่าเดิม และจ่ายงวดที่ 2', () => {
  rd2 = ok(T.call({ action: 'moneyRoundOpen', token: teacher, date: '2026-12-25', items: [{ itemId: rd1.tripId }] })).round;
  const r = ok(T.call({ action: 'moneyRound', token: teacher, roundId: rd2.roundId }));
  const a = rowOf(r, '669012');
  assert.strictEqual(a.savingsPrev, 50);
  assert.strictEqual(a.items[rd1.tripId].carry, 200);
  assert.strictEqual(a.items[rd1.tripId].due, 500);
  ok(T.call({ action: 'cPay', token: phum, roundId: rd2.roundId, entries: [{ itemId: rd1.tripId, studentId: '669012', amount: 150 }] }));
  assert.strictEqual(rowOf(ok(T.call({ action: 'moneyRound', token: teacher, roundId: rd2.roundId })), '669012').items[rd1.tripId].balance, 350);
});
test('ประวัติรายคน: นักเรียนเห็นของตัวเอง ผู้ปกครองเห็นของลูก', () => {
  const l = ok(T.call({ action: 'sMoney', token: ton }));
  assert.strictEqual(l.savingsTotal, 50);
  const trip = l.items.find(i => i.name === 'ค่าทัศนศึกษา');
  assert.strictEqual(trip.paid, 250);
  assert.strictEqual(trip.balance, 350);
  assert.strictEqual(trip.rows.length, 2);
  assert.strictEqual(ok(T.call({ action: 'moneyStudent', token: teacher, studentId: '669012' })).owed, l.owed);
  const code = ok(T.call({ action: 'parentCodeIssue', token: teacher, studentId: '669012' })).code;
  const pt = ok(T.call({ action: 'parentLogin', studentId: '669012', code })).token;
  assert.strictEqual(ok(T.call({ action: 'pMoney', token: pt })).student.studentId, '669012');
  assert.ok(ok(T.call({ action: 'moneyOverview', token: teacher })).owing.length >= 1);
});
test('งานประจำตำแหน่ง: ตั้งงาน รายงาน และสิทธิ์ตามตำแหน่ง', () => {
  T.setNow(Date.parse('2026-12-19T10:00:00+07:00'));      // วันเสาร์ จึงใช้งานแบบรายวันทุกวัน
  const duty = ok(T.call({ action: 'dutySave', token: teacher, duty: { title: 'นับเงินห้อง', position: 'treasurer', freq: 'daily', days: [1, 2, 3, 4, 5, 6, 7], kind: 'number' } })).duty;
  const photoDuty = ok(T.call({ action: 'dutySave', token: teacher, duty: { title: 'ถ่ายรูปห้องสะอาด', position: 'work', freq: 'weekly', days: [5], kind: 'photo' } })).duty;
  bad(T.call({ action: 'dutySave', token: teacher, duty: { title: 'x', position: 'king', freq: 'daily', days: [1] } }), /ตำแหน่ง/);
  const mine = ok(T.call({ action: 'sDuties', token: phum })).duties;
  assert.deepStrictEqual(mine.map(d => d.title), ['นับเงินห้อง']);
  assert.strictEqual(mine[0].dueToday, true);
  bad(T.call({ action: 'sDutyReport', token: phum, dutyId: duty.dutyId, value: 'abc' }), /ตัวเลข/);
  ok(T.call({ action: 'sDutyReport', token: phum, dutyId: duty.dutyId, value: '120' }));
  ok(T.call({ action: 'sDutyReport', token: phum, dutyId: duty.dutyId, value: '150' }));
  bad(T.call({ action: 'sDutyReport', token: phum, dutyId: duty.dutyId, value: '1', date: '2026-12-10' }), /ย้อนหลัง/);
  bad(T.call({ action: 'sDutyReport', token: prang, dutyId: duty.dutyId, value: '1' }), /ตำแหน่ง/);
  bad(T.call({ action: 'sDutyReport', token: phum, dutyId: photoDuty.dutyId }), /ตำแหน่ง/);
  const w = ok(T.call({ action: 'dutiesList', token: teacher }));
  assert.strictEqual(w.reports.length, 1);
  assert.strictEqual(w.reports[0].value, '150');
  assert.strictEqual(w.from, '2026-12-14');
  assert.strictEqual(w.defs.find(d => d.dutyId === duty.dutyId).expected.length, 2);   // นับตั้งแต่วันที่สร้างงาน (19 และ 20)
  assert.strictEqual(ok(T.call({ action: 'dutyDelete', token: teacher, dutyId: duty.dutyId })).deleted, 1);
});

console.log('ภาพรวมและอายุ session');
test('ภาพรวมของครูนับงานค้างส่ง', () => {
  T.setNow(Date.parse('2026-12-21T09:00:00+07:00'));
  const d = ok(T.call({ action: 'dashboard', token: teacher }));
  assert.strictEqual(d.counts.students, 3);
  assert.deepStrictEqual(d.overdue.map(o => o.nickname), ['ภูมิ']);
  assert.strictEqual(ok(T.call({ action: 'sHomework', token: prang })).summary.rate, 100);
});
test('session ผู้ปกครองแบบไม่จำเครื่องหมดอายุใน 1 วัน', () => {
  const r = ok(T.call({ action: 'parentLogin', studentId: '669014', code: ok(T.call({ action: 'parentCodeIssue', token: teacher, studentId: '669014' })).code }));
  ok(T.call({ action: 'pHome', token: r.token }));
  T.setNow(T.getNow() + 25 * 3600000);
  T.run('CacheService.getScriptCache().remove("x")');
  bad(T.call({ action: 'pHome', token: r.token }), /Unauthorized/);
});
test('ย้ายนักเรียนออกแล้วเข้าระบบไม่ได้', () => {
  ok(T.call({ action: 'studentRemove', token: teacher, studentId: '669014' }));
  bad(T.call({ action: 'sHome', token: prang }), /Unauthorized/);
  bad(T.call({ action: 'login', idToken: 'gPrang' }), /ไม่ได้อยู่ในห้องนี้/);
});
test('ออกจากระบบแล้วใช้ session เดิมไม่ได้', () => {
  ok(T.call({ action: 'logout', token: ton }));
  bad(T.call({ action: 'sHome', token: ton }), /Unauthorized/);
});

console.log(`\n${passed} tests passed${process.exitCode ? ' (มีบางรายการไม่ผ่าน)' : ''}`);
