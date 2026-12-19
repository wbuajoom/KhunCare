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
