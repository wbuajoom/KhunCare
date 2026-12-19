// Subject.gs — หน้าของครูผู้สอนที่เปิดจากลิงก์ส่วนตัว (ไม่ต้องล็อกอิน ไม่ต้องใส่รหัส)
// ลิงก์ = รหัสสุ่มยาว 48 ตัว ผูกกับวิชาเดียวในห้องนี้ ; ครูที่ปรึกษาออกลิงก์ใหม่ได้ทุกเมื่อ ลิงก์เดิมจะใช้ไม่ได้ทันที
// ครูผู้สอนเห็นเฉพาะการบ้านและหลักฐานของวิชาตัวเอง ไม่เห็นข้อมูลผู้ปกครอง เงินห้อง หรือวิชาอื่น

const SUBJECT_ACTIONS = ['subjectGet', 'subjectRoster', 'subjectHwSave', 'subjectHwStatus', 'subjectReview', 'subjectSign', 'subjectFile'];

function subjectApi(action, body) {
  const subject = sj_verify_(body.k);
  if (!subject) return { ok: false, error: 'ลิงก์นี้ใช้ไม่ได้แล้ว กรุณาขอลิงก์ใหม่จากครูที่ปรึกษา' };
  const actor = { kind: 'subject', subjectId: subject.subjectId, name: subject.teacherName || 'ครูผู้สอน' };
  switch (action) {
    case 'subjectGet': return sj_get_(subject, body);
    case 'subjectRoster': {
      const h = db_find('Homework', 'hwId', String(body.hwId || ''));
      if (!h || h.subjectId !== subject.subjectId) fail('ไม่พบการบ้านนี้');
      return { ok: true, homework: hw_public_(h, hw_subjects_()), roster: hw_roster_(h.hwId), signoff: db_find('Signoffs', 'hwId', h.hwId) };
    }
    case 'subjectHwSave': return { ok: true, homework: hw_save_(Object.assign({}, body, { subjectId: subject.subjectId }), actor) };
    case 'subjectHwStatus': return { ok: true, homework: hw_setStatus_(String(body.hwId), String(body.status), actor) };
    case 'subjectReview': return { ok: true, result: hw_review_(String(body.hwId), String(body.studentId), String(body.decision), body.note, actor) };
    case 'subjectSign': return { ok: true, signoff: hw_sign_(String(body.hwId), body.signerName || actor.name, body.signature, actor) };
    case 'subjectFile': return hw_file_(body.fileId, { kind: 'subject', subjectId: subject.subjectId });
  }
  return { ok: false, error: 'Unknown action' };
}

function sj_verify_(k) {
  k = String(k || '');
  if (k.indexOf('kt_') !== 0 || k.length < 40 || k.length > 80) return null;
  const s = db_find('Subjects', 'linkToken', k);
  if (!s || String(s.active).toLowerCase() === 'false') return null;
  return s;
}

function sj_get_(subject, body) {
  const term = kc_term(body);
  db_lock(function () {
    db_update('Subjects', 'subjectId', subject.subjectId,
      { linkOpenedAt: kc_iso(), linkOpenCount: Number(subject.linkOpenCount || 0) + 1 });
  });
  const subjects = hw_subjects_();
  const subs = db_all('Submissions');
  const signs = {};
  db_all('Signoffs').forEach(function (x) { signs[x.hwId] = x; });
  const total = db_where('Students', function (s) { return String(s.status) !== 'moved'; }).length;
  const today = kc_today();
  const items = hw_list_(term, { subjectId: subject.subjectId }).map(function (h) {
    const mine = subs.filter(function (x) { return x.hwId === h.hwId; });
    const overdue = h.status === 'confirmed' && String(h.dueDate).slice(0, 10) < today ? total - mine.length : 0;
    return Object.assign(hw_public_(h, subjects), {
      total: total, submitted: mine.length,
      waitingReview: mine.filter(function (x) { return x.status === 'submitted'; }).length,
      confirmedCount: mine.filter(function (x) { return x.status === 'confirmed'; }).length,
      overdue: Math.max(0, overdue), signedBy: signs[h.hwId] ? signs[h.hwId].signerName : ''
    });
  });
  return {
    ok: true, term: term, className: kc_setting('className', ''),
    subject: { subjectId: subject.subjectId, code: subject.code, name: subject.name, teacherName: subject.teacherName, room: subject.room },
    homework: items
  };
}
