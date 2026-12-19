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
