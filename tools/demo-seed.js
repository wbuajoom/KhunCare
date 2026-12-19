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
