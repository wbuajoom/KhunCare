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
