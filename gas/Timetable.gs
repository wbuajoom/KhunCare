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
