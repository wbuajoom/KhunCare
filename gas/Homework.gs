// Homework.gs — สมุดการบ้าน: ใช้ร่วมกันระหว่างครูที่ปรึกษา นักเรียน หัวหน้าห้อง ผู้ปกครอง และครูผู้สอน
//
// สถานะการบ้าน (Homework.status)
//   pending   = หัวหน้าห้องบันทึกแล้ว รอครูผู้สอนยืนยัน (นักเรียนเห็นพร้อมป้าย "รอครูยืนยัน")
//   confirmed = ครูผู้สอนหรือครูที่ปรึกษายืนยันแล้ว
//   rejected  = ครูผู้สอนแจ้งว่าไม่ใช่การบ้าน (นักเรียนไม่เห็น)
// สถานะการส่ง (Submissions.status)
//   submitted = นักเรียนส่งหลักฐานแล้ว รอครูตรวจ
//   confirmed = ครูยืนยันการส่ง
//   returned  = ครูส่งกลับให้แก้ (นักเรียนส่งใหม่ได้)

const HW_MAX_FILES = 4;
const HW_MAX_FILE_BYTES = 5 * 1024 * 1024;
const HW_FOLDER_NAME = 'KhunCare-หลักฐานการบ้าน';

function kc_term(body) {
  const t = String((body && body.term) || '').trim();
  return /^\d\/\d{4}$/.test(t) ? t : kc_setting('term', '2/2569');
}

function hw_subjects_() {
  const map = {};
  db_all('Subjects').forEach(function (s) { map[s.subjectId] = s; });
  return map;
}

function hw_public_(h, subjects) {
  const s = subjects[h.subjectId] || {};
  return {
    hwId: h.hwId, subjectId: h.subjectId, subjectCode: s.code || '', subjectName: s.name || '', teacherName: s.teacherName || '',
    color: s.color || '', date: String(h.date || '').slice(0, 10), period: h.period === '' ? '' : Number(h.period),
    title: h.title, detail: h.detail, dueDate: String(h.dueDate || '').slice(0, 10), status: h.status,
    createdByName: h.createdByName, createdAt: h.createdAt, confirmedAt: h.confirmedAt,
    photoIds: hw_ids_(h.photoIds), noHomework: kc_true(h.noHomework)
  };
}

function hw_ids_(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(String); }

// การบ้านทั้งหมดของภาคเรียน (ไม่รวมรายการ "คาบนี้ไม่มีการบ้าน")
function hw_list_(term, opts) {
  opts = opts || {};
  return db_where('Homework', function (h) {
    if (String(h.term) !== term) return false;
    if (kc_true(h.noHomework)) return false;
    if (!opts.includeRejected && h.status === 'rejected') return false;
    if (opts.subjectId && h.subjectId !== opts.subjectId) return false;
    return true;
  }).sort(function (a, b) { return String(b.dueDate).localeCompare(String(a.dueDate)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
}

// สถานะของนักเรียน 1 คน ต่อการบ้าน 1 ชิ้น
function hw_studentState_(h, sub, today) {
  const due = String(h.dueDate || '').slice(0, 10);
  if (sub) {
    const late = due && String(sub.submittedAt).slice(0, 10) > due;
    if (sub.status === 'returned') return { key: 'returned', label: 'ครูส่งกลับให้แก้', late: late };
    if (sub.status === 'confirmed') return { key: 'confirmed', label: late ? 'ส่งช้า · ครูยืนยันแล้ว' : 'ครูยืนยันแล้ว', late: late };
    return { key: 'submitted', label: late ? 'ส่งช้า · รอครูตรวจ' : 'ส่งแล้ว · รอครูตรวจ', late: late };
  }
  if (due && due < today) return { key: 'overdue', label: 'ค้างส่ง', late: true };
  return { key: 'todo', label: 'ยังไม่ส่ง', late: false };
}

function hw_studentView_(studentId, term) {
  const subjects = hw_subjects_();
  const today = kc_today();
  const subs = {};
  db_where('Submissions', function (x) { return String(x.studentId) === String(studentId); })
    .forEach(function (x) { subs[x.hwId] = x; });
  const signs = {};
  db_all('Signoffs').forEach(function (x) { signs[x.hwId] = x; });
  return hw_list_(term).map(function (h) {
    const sub = subs[h.hwId] || null;
    const st = hw_studentState_(h, sub, today);
    return Object.assign(hw_public_(h, subjects), {
      state: st.key, stateLabel: st.label, late: st.late,
      submission: sub ? { method: sub.method, note: sub.note, fileIds: hw_ids_(sub.fileIds), submittedAt: sub.submittedAt,
        status: sub.status, reviewNote: sub.reviewNote, reviewedAt: sub.reviewedAt } : null,
      signedBy: signs[h.hwId] ? signs[h.hwId].signerName : ''
    });
  });
}

function hw_summary_(items) {
  const c = { total: items.length, submitted: 0, confirmed: 0, late: 0, overdue: 0, todo: 0, returned: 0 };
  items.forEach(function (i) {
    if (i.state === 'confirmed') c.confirmed++;
    if (i.state === 'submitted') c.submitted++;
    if (i.state === 'overdue') c.overdue++;
    if (i.state === 'todo') c.todo++;
    if (i.state === 'returned') c.returned++;
    if (i.late && (i.state === 'confirmed' || i.state === 'submitted')) c.late++;
  });
  const dueItems = items.filter(function (i) { return i.state !== 'todo'; }).length;
  c.rate = dueItems ? Math.round(100 * (c.confirmed + c.submitted) / dueItems) : 100;
  return c;
}

// รายชื่อนักเรียนพร้อมสถานะการส่งของการบ้าน 1 ชิ้น (ใช้ทั้งครูที่ปรึกษาและครูผู้สอน)
function hw_roster_(hwId) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  const today = kc_today();
  const subs = {};
  db_where('Submissions', function (x) { return x.hwId === hwId; }).forEach(function (x) { subs[x.studentId] = x; });
  const students = db_where('Students', function (s) { return String(s.status) !== 'moved'; })
    .sort(function (a, b) { return Number(a.no) - Number(b.no); });
  return students.map(function (s) {
    const sub = subs[s.studentId] || null;
    const st = hw_studentState_(h, sub, today);
    return {
      studentId: String(s.studentId), no: s.no, name: kc_studentName(s), nickname: s.nickname,
      state: st.key, stateLabel: st.label, late: st.late,
      method: sub ? sub.method : '', note: sub ? sub.note : '', fileIds: sub ? hw_ids_(sub.fileIds) : [],
      submittedAt: sub ? sub.submittedAt : '', reviewNote: sub ? sub.reviewNote : ''
    };
  });
}

// ─── การเปลี่ยนแปลง ─────────────────────────────────────────
// บันทึก/แก้ไขการบ้าน ; actor = { kind: 'teacher'|'rep'|'subject', name, studentId? , subjectId? }
function hw_save_(body, actor) {
  const term = kc_term(body);
  const noHw = kc_true(body.noHomework);
  const subjectId = String(body.subjectId || '');
  if (!db_find('Subjects', 'subjectId', subjectId)) fail('กรุณาเลือกวิชา');
  if (actor.kind === 'subject' && subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
  const rec = {
    term: term, subjectId: subjectId,
    date: kc_date(body.date, 'วันที่', true),
    period: body.period === '' || body.period == null ? '' : Number(body.period),
    title: noHw ? 'คาบนี้ไม่มีการบ้าน' : kc_txt(body.title, 200, 'ชื่องาน', true),
    detail: noHw ? '' : kc_txt(body.detail, 1000, 'รายละเอียด', false),
    dueDate: noHw ? '' : kc_date(body.dueDate, 'กำหนดส่ง', true),
    noHomework: noHw
  };
  const photos = hw_saveFiles_(body.photos, 'board');
  return db_lock(function () {
    if (body.hwId) {
      const old = db_find('Homework', 'hwId', body.hwId);
      if (!old) fail('ไม่พบการบ้านนี้');
      if (actor.kind === 'rep' && (old.createdBy !== actor.studentId || old.status !== 'pending')) {
        fail('แก้ได้เฉพาะรายการที่คุณบันทึกและครูยังไม่ยืนยัน');
      }
      if (actor.kind === 'subject' && old.subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
      const patch = Object.assign({}, rec);
      if (photos.length) patch.photoIds = hw_ids_(old.photoIds).concat(photos).join(',');
      if (actor.kind !== 'rep') { patch.status = 'confirmed'; patch.confirmedAt = old.confirmedAt || kc_iso(); }
      return db_update('Homework', 'hwId', body.hwId, patch);
    }
    const isRep = actor.kind === 'rep';
    return db_insert('Homework', Object.assign(rec, {
      hwId: kc_id('hw'), createdBy: isRep ? actor.studentId : actor.kind, createdByName: actor.name,
      createdAt: kc_iso(), status: isRep ? 'pending' : 'confirmed', confirmedAt: isRep ? '' : kc_iso(),
      photoIds: photos.join(',')
    }));
  });
}

function hw_setStatus_(hwId, status, actor) {
  if (['confirmed', 'rejected', 'pending'].indexOf(status) < 0) fail('สถานะไม่ถูกต้อง');
  return db_lock(function () {
    const h = db_find('Homework', 'hwId', hwId);
    if (!h) fail('ไม่พบการบ้านนี้');
    if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้แก้ได้เฉพาะวิชาของคุณ');
    return db_update('Homework', 'hwId', hwId, { status: status, confirmedAt: status === 'confirmed' ? kc_iso() : '' });
  });
}

// นักเรียนส่งหลักฐาน
function hw_submit_(studentId, body) {
  const h = db_find('Homework', 'hwId', String(body.hwId || ''));
  if (!h || h.status === 'rejected' || kc_true(h.noHomework)) fail('ไม่พบการบ้านนี้');
  const method = ['photo', 'file', 'inperson'].indexOf(body.method) >= 0 ? body.method : 'photo';
  const note = kc_txt(body.note, 500, 'ข้อความถึงครู', false);
  const files = method === 'inperson' ? [] : hw_saveFiles_(body.files, 'sub-' + studentId);
  if (method !== 'inperson' && !files.length) fail('กรุณาแนบรูปหรือไฟล์อย่างน้อย 1 ไฟล์');
  return db_lock(function () {
    const old = db_where('Submissions', function (x) { return x.hwId === h.hwId && String(x.studentId) === String(studentId); })[0];
    const rec = { hwId: h.hwId, studentId: String(studentId), method: method, note: note, fileIds: files.join(','),
      submittedAt: kc_iso(), status: 'submitted', reviewedAt: '', reviewNote: '' };
    if (old) {
      if (old.status === 'confirmed') fail('ครูยืนยันการส่งงานนี้แล้ว');
      return db_update('Submissions', 'subId', old.subId, rec);
    }
    return db_insert('Submissions', Object.assign({ subId: kc_id('sub') }, rec));
  });
}

// ครูตรวจ: decision = confirm | return | received (รับตัวเล่มแล้ว สำหรับคนที่ยังไม่ได้ส่งในระบบ)
function hw_review_(hwId, studentId, decision, note, actor) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้ตรวจได้เฉพาะวิชาของคุณ');
  if (!db_find('Students', 'studentId', studentId)) fail('ไม่พบนักเรียน');
  note = kc_txt(note, 300, 'หมายเหตุ', false);
  return db_lock(function () {
    const old = db_where('Submissions', function (x) { return x.hwId === hwId && String(x.studentId) === String(studentId); })[0];
    if (decision === 'received') {
      const rec = { method: 'inperson', status: 'confirmed', reviewedAt: kc_iso(), reviewNote: note || 'ส่งตัวเล่มกับครู' };
      if (old) return db_update('Submissions', 'subId', old.subId, rec);
      return db_insert('Submissions', Object.assign({ subId: kc_id('sub'), hwId: hwId, studentId: String(studentId),
        note: '', fileIds: '', submittedAt: kc_iso() }, rec));
    }
    if (!old) fail('นักเรียนคนนี้ยังไม่ได้ส่งงาน');
    if (decision === 'confirm') return db_update('Submissions', 'subId', old.subId, { status: 'confirmed', reviewedAt: kc_iso(), reviewNote: note });
    if (decision === 'return') {
      if (!note) fail('กรุณาเขียนบอกนักเรียนว่าต้องแก้อะไร');
      return db_update('Submissions', 'subId', old.subId, { status: 'returned', reviewedAt: kc_iso(), reviewNote: note });
    }
    fail('คำสั่งไม่ถูกต้อง');
  });
}

function hw_sign_(hwId, signerName, signatureDataUrl, actor) {
  const h = db_find('Homework', 'hwId', hwId);
  if (!h) fail('ไม่พบการบ้านนี้');
  if (actor.kind === 'subject' && h.subjectId !== actor.subjectId) fail('ลิงก์นี้ลงนามได้เฉพาะวิชาของคุณ');
  signerName = kc_txt(signerName, 100, 'ชื่อผู้ลงนาม', true);
  const ids = signatureDataUrl ? hw_saveFiles_([{ name: 'signature.png', dataUrl: signatureDataUrl }], 'sign') : [];
  return db_lock(function () {
    const rec = { hwId: hwId, signerName: signerName, signedAt: kc_iso(), signatureFileId: ids[0] || '' };
    if (db_find('Signoffs', 'hwId', hwId)) return db_update('Signoffs', 'hwId', hwId, rec);
    return db_insert('Signoffs', rec);
  });
}

// ─── ไฟล์หลักฐาน (Google Drive ของครูที่ปรึกษา ไม่เปิดสาธารณะ) ─────
function kc_storageFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('KC_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* โฟลเดอร์ถูกลบ สร้างใหม่ */ }
  }
  const folder = DriveApp.createFolder(HW_FOLDER_NAME);
  props.setProperty('KC_FOLDER_ID', folder.getId());
  return folder;
}

// files = [{ name, dataUrl: 'data:image/jpeg;base64,...' }]
function hw_saveFiles_(files, prefix) {
  if (!files || !files.length) return [];
  if (files.length > HW_MAX_FILES) fail('แนบได้ไม่เกิน ' + HW_MAX_FILES + ' ไฟล์');
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  const folder = kc_storageFolder_();
  return files.map(function (f, i) {
    const m = /^data:([\w/+.-]+);base64,(.+)$/.exec(String((f && f.dataUrl) || ''));
    if (!m || allowed.indexOf(m[1]) < 0) fail('รองรับเฉพาะรูปภาพหรือไฟล์ PDF');
    const bytes = Utilities.base64Decode(m[2]);
    if (bytes.length > HW_MAX_FILE_BYTES) fail('ไฟล์ใหญ่เกิน 5 MB');
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[m[1]];
    const name = prefix + '-' + kc_today() + '-' + (i + 1) + '.' + ext;
    return folder.createFile(Utilities.newBlob(bytes, m[1], name)).getId();
  });
}

// เปิดดูไฟล์: ผู้ขอต้องมีสิทธิ์เห็นการบ้านหรือการส่งที่ไฟล์นั้นสังกัด
// viewer = { kind: 'teacher' } | { kind: 'student'|'parent', studentId } | { kind: 'subject', subjectId }
function hw_file_(fileId, viewer) {
  fileId = String(fileId || '');
  if (!/^[\w-]{10,}$/.test(fileId)) fail('ไม่พบไฟล์');
  let allowed = viewer.kind === 'teacher';
  if (!allowed) {
    const hw = db_where('Homework', function (h) { return hw_ids_(h.photoIds).indexOf(fileId) >= 0; })[0];
    const sub = db_where('Submissions', function (x) { return hw_ids_(x.fileIds).indexOf(fileId) >= 0; })[0];
    if (hw && hw.status !== 'rejected') {
      allowed = viewer.kind === 'subject' ? hw.subjectId === viewer.subjectId : true;
    }
    if (!allowed && sub) {
      if (viewer.kind === 'subject') {
        const h = db_find('Homework', 'hwId', sub.hwId);
        allowed = !!h && h.subjectId === viewer.subjectId;
      } else {
        allowed = String(sub.studentId) === String(viewer.studentId);
      }
    }
  }
  if (!allowed && viewer.kind === 'student') {
    // ใบนำฝากเปิดได้เฉพาะเหรัญญิก รูปรายงานงานเปิดได้เฉพาะผู้รายงานหรือคนถือตำแหน่งเดียวกัน
    const rd = db_where('Rounds', function (r) { return String(r.depositSlip || '').split(',').indexOf(fileId) >= 0; })[0];
    if (rd) allowed = (viewer.positions || []).indexOf('treasurer') >= 0;
    const dr = db_where('DutyReports', function (r) { return String(r.photoIds || '').split(',').indexOf(fileId) >= 0; })[0];
    if (dr) allowed = String(dr.studentId) === String(viewer.studentId);
  }
  if (!allowed) fail('ไม่มีสิทธิ์เปิดไฟล์นี้');
  const blob = DriveApp.getFileById(fileId).getBlob();
  return { ok: true, name: blob.getName(), dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
