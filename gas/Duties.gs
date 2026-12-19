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
