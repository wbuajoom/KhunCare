// Money.gs — เงินห้อง เงินออม และเงินส่งต่อ (เก็บเป็นรอบ ตั้งรายการก่อนเก็บทุกครั้ง)
//
// รายการเก็บ (MoneyItems) = แม่แบบ เช่น เงินห้อง 20 บาท/เดือน
// รอบเก็บ (Rounds) = ครูเปิดรอบแล้วเลือกรายการ + แก้ยอดต่อคนได้ ข้อมูลเก็บเป็นสำเนา (items) ไม่ย้อนแก้เมื่อแม่แบบเปลี่ยน
// การรับเงิน (Payments) = ยอดที่เหรัญญิกรับในรอบนั้น ต่อ รายการ+นักเรียน (ตั้งค่าซ้ำได้ ใช้ค่าล่าสุด)
// เงินออม (itemId = 'savings') ไม่มียอดเรียกเก็บ แต่ละคนฝากไม่เท่ากัน
// ยอดค้าง = ยอดเรียกเก็บทุกรอบก่อนหน้า + รอบนี้ − ยอดที่จ่ายแล้ว จ่ายเป็นงวดได้เมื่อรายการอนุญาต

const MONEY_SAVINGS = 'savings';
const MONEY_MAX = 100000;

// ─── รายการเก็บ ─────────────────────────────────────────────
function m_amount_(v, label) {
  const n = Number(v);
  if (!isFinite(n) || n < 0 || n > MONEY_MAX) fail(label + 'ไม่ถูกต้อง');
  return Math.round(n * 100) / 100;
}

function m_itemsList_() {
  return { ok: true, items: db_all('MoneyItems').map(m_itemOut_) };
}
function m_itemOut_(i) {
  return Object.assign({}, i, { amount: Number(i.amount) || 0, allowPartial: kc_true(i.allowPartial), active: i.active === '' ? true : kc_true(i.active),
    studentIds: String(i.studentIds || '').split(',').filter(String) });
}

function m_itemSave_(it) {
  const name = kc_txt(it.name, 60, 'ชื่อรายการ', true);
  const kind = ['weekly', 'monthly', 'once'].indexOf(it.kind) >= 0 ? it.kind : 'monthly';
  const dest = it.dest === 'forward' ? 'forward' : 'fund';
  const audience = it.audience === 'selected' ? 'selected' : 'all';
  const known = {};
  db_all('Students').forEach(function (s) { known[String(s.studentId)] = true; });
  const ids = audience === 'selected' ? (it.studentIds || []).map(String).filter(function (x) { return known[x]; }) : [];
  if (audience === 'selected' && !ids.length) fail('กรุณาเลือกนักเรียนที่ต้องจ่ายรายการนี้');
  const rec = { name: name, amount: m_amount_(it.amount, 'ยอดเงิน'), kind: kind, dest: dest, allowPartial: !!it.allowPartial,
    audience: audience, studentIds: ids.join(','), note: kc_txt(it.note, 200, 'หมายเหตุ', false), active: it.active === false ? false : true };
  return db_lock(function () {
    if (it.itemId) {
      const r = db_update('MoneyItems', 'itemId', it.itemId, rec);
      if (!r) fail('ไม่พบรายการนี้');
      return m_itemOut_(r);
    }
    return m_itemOut_(db_insert('MoneyItems', Object.assign({ itemId: kc_id('mi'), createdAt: kc_iso() }, rec)));
  });
}

function m_itemDelete_(itemId) {
  return db_lock(function () {
    const used = db_all('Rounds').some(function (r) { return m_roundItems_(r).some(function (i) { return i.itemId === itemId; }); });
    if (used) { db_update('MoneyItems', 'itemId', itemId, { active: false }); return { ok: true, archived: true }; }
    db_delete('MoneyItems', function (i) { return i.itemId === itemId; });
    return { ok: true, deleted: true };
  });
}

// ─── รอบเก็บ ────────────────────────────────────────────────
function m_roundItems_(r) {
  try { return JSON.parse(r.items || '[]'); } catch (e) { return []; }
}
function m_roundOut_(r) {
  return Object.assign({}, r, { items: m_roundItems_(r), depositAmount: r.depositAmount === '' ? null : Number(r.depositAmount),
    depositSlip: String(r.depositSlip || '').split(',').filter(String) });
}
function m_students_() {
  return db_all('Students').filter(function (s) { return String(s.status || 'active') !== 'left'; })
    .sort(function (a, b) { return Number(a.no) - Number(b.no); });
}
function m_applies_(item, sid) {
  return item.audience !== 'selected' || (item.studentIds || []).indexOf(String(sid)) >= 0;
}

function m_roundOpen_(body, user) {
  const date = kc_date(body.date || kc_today(), 'วันที่เก็บเงิน', true);
  const picked = body.items || [];
  if (picked.length > 20) fail('เลือกรายการได้ไม่เกิน 20 รายการ');
  const items = picked.map(function (p) {
    const m = db_find('MoneyItems', 'itemId', p.itemId);
    if (!m) fail('ไม่พบรายการเก็บเงินที่เลือก');
    const o = m_itemOut_(m);
    return { itemId: o.itemId, name: o.name, amount: p.amount === undefined ? o.amount : m_amount_(p.amount, 'ยอดของ ' + o.name),
      dest: o.dest, allowPartial: o.allowPartial, audience: o.audience, studentIds: o.studentIds, kind: o.kind };
  });
  return db_lock(function () {
    if (db_where('Rounds', function (r) { return r.status === 'open'; }).length) fail('มีรอบที่ยังเปิดอยู่ กรุณาปิดรอบนั้นก่อน');
    const r = db_insert('Rounds', { roundId: kc_id('rd'), date: date, status: 'open', items: JSON.stringify(items), openedAt: kc_iso(),
      depositAmount: '', depositNote: '', closedBy: '' });
    return m_roundOut_(r);
  });
}

function m_roundsList_() {
  const rounds = db_all('Rounds'), pays = db_all('Payments');
  return { ok: true, rounds: rounds.map(function (r) {
    const o = m_roundOut_(r);
    o.totals = m_totals_(o, pays.filter(function (p) { return p.roundId === r.roundId; }));
    return o;
  }).reverse() };
}

function m_totals_(round, pays) {
  const t = { savings: 0, savingsCount: 0, fund: 0, forward: 0, perItem: {} };
  const dest = {};
  round.items.forEach(function (i) { dest[i.itemId] = i.dest; t.perItem[i.itemId] = 0; });
  pays.forEach(function (p) {
    const a = Number(p.amount) || 0;
    if (p.itemId === MONEY_SAVINGS) { t.savings += a; t.savingsCount++; return; }
    t.perItem[p.itemId] = (t.perItem[p.itemId] || 0) + a;
    if (dest[p.itemId] === 'forward') t.forward += a; else t.fund += a;
  });
  t.expectedDeposit = t.savings;
  return t;
}

// ตารางรายคนของรอบหนึ่ง: ยอดค้างก่อนรอบ เรียกเก็บรอบนี้ จ่ายแล้วในรอบนี้ คงค้าง
function m_roundGet_(roundId) {
  const all = db_all('Rounds');
  const idx = all.findIndex(function (r) { return r.roundId === roundId; });
  if (idx < 0) fail('ไม่พบรอบเก็บเงินนี้');
  const round = m_roundOut_(all[idx]);
  const pays = db_all('Payments');
  const before = all.slice(0, idx).map(m_roundOut_);
  const beforeIds = {};
  before.forEach(function (r) { beforeIds[r.roundId] = true; });
  const prevSavingsRound = before.length ? before[before.length - 1] : null;
  const rows = m_students_().map(function (s) {
    const sid = String(s.studentId), mine = pays.filter(function (p) { return String(p.studentId) === sid; });
    const row = { studentId: sid, no: s.no, name: kc_studentName(s), nickname: s.nickname, items: {}, savings: null, savingsPrev: 0 };
    const sav = mine.filter(function (p) { return p.roundId === roundId && p.itemId === MONEY_SAVINGS; })[0];
    row.savings = sav ? Number(sav.amount) : null;
    for (let k = before.length - 1; k >= 0; k--) {
      const q = mine.filter(function (p) { return p.roundId === before[k].roundId && p.itemId === MONEY_SAVINGS; })[0];
      if (q) { row.savingsPrev = Number(q.amount); break; }
    }
    round.items.forEach(function (it) {
      if (!m_applies_(it, sid)) return;
      let owedBefore = 0;
      before.forEach(function (r) {
        r.items.forEach(function (x) { if (x.itemId === it.itemId && m_applies_(x, sid)) owedBefore += Number(x.amount) || 0; });
      });
      const paidBefore = mine.filter(function (p) { return p.itemId === it.itemId && beforeIds[p.roundId]; })
        .reduce(function (a, p) { return a + Number(p.amount); }, 0);
      const paid = mine.filter(function (p) { return p.itemId === it.itemId && p.roundId === roundId; })
        .reduce(function (a, p) { return a + Number(p.amount); }, 0);
      const carry = Math.max(0, owedBefore - paidBefore);
      const due = carry + Number(it.amount);
      row.items[it.itemId] = { carry: carry, charge: Number(it.amount), due: due, paid: paid, balance: Math.max(0, due - paid) };
    });
    return row;
  });
  return { ok: true, round: round, rows: rows, totals: m_totals_(round, pays.filter(function (p) { return p.roundId === roundId; })),
    prevDate: prevSavingsRound ? prevSavingsRound.date : '' };
}

// entries = [{ itemId, studentId, amount }]  amount = ยอดรวมที่จ่ายในรอบนี้ (0 = ล้างค่า / ไม่ฝาก)
function m_payMany_(roundId, entries, who) {
  if (!entries || !entries.length) fail('ไม่มีรายการที่จะบันทึก');
  if (entries.length > 200) fail('บันทึกได้ครั้งละไม่เกิน 200 รายการ');
  return db_lock(function () {
    const round = db_find('Rounds', 'roundId', roundId);
    if (!round) fail('ไม่พบรอบเก็บเงินนี้');
    if (round.status !== 'open') fail('รอบนี้ปิดแล้ว แก้ไขยอดไม่ได้');
    const view = m_roundGet_(roundId);
    const byStudent = {};
    view.rows.forEach(function (r) { byStudent[r.studentId] = r; });
    const writes = [];
    entries.forEach(function (e) {
      const sid = String(e.studentId), row = byStudent[sid];
      if (!row) fail('ไม่พบนักเรียนรหัส ' + sid);
      const amt = m_amount_(e.amount, 'ยอดเงิน');
      if (e.itemId !== MONEY_SAVINGS) {
        const it = view.round.items.find(function (x) { return x.itemId === e.itemId; });
        const cell = row.items[e.itemId];
        if (!it || !cell) fail('นักเรียนคนนี้ไม่ต้องจ่ายรายการนี้');
        if (amt > cell.due) fail('ยอดเกินที่ต้องจ่าย (' + cell.due + ' บาท)');
        if (!it.allowPartial && amt > 0 && amt !== cell.due) fail('รายการ ' + it.name + ' ต้องจ่ายเต็มจำนวน ' + cell.due + ' บาท');
      }
      writes.push({ itemId: String(e.itemId), studentId: sid, amount: amt });
    });
    writes.forEach(function (w) {
      db_delete('Payments', function (p) { return p.roundId === roundId && p.itemId === w.itemId && String(p.studentId) === w.studentId; });
      if (w.amount > 0) db_insert('Payments', { payId: kc_id('py'), roundId: roundId, itemId: w.itemId, studentId: w.studentId,
        amount: w.amount, paidAt: kc_iso(), recordedBy: who });
    });
    return m_roundGet_(roundId);
  });
}

// ปิดรอบ + บันทึกยอดนำฝากจริง (เหรัญญิกหรือครู)
function m_close_(body, who) {
  const roundId = String(body.roundId || '');
  const dep = m_amount_(body.depositAmount, 'ยอดนำฝาก');
  const slip = hw_saveFiles_(body.slips, 'slip');
  return db_lock(function () {
    const r = db_find('Rounds', 'roundId', roundId);
    if (!r) fail('ไม่พบรอบเก็บเงินนี้');
    if (r.status !== 'open') fail('รอบนี้ปิดไปแล้ว');
    const patch = { status: 'closed', closedAt: kc_iso(), depositAmount: dep, closedBy: who, depositDate: kc_date(body.depositDate || kc_today(), 'วันที่นำฝาก', true),
      depositNote: kc_txt(body.depositNote, 300, 'หมายเหตุ', false), reviewNote: '' };
    if (slip.length) patch.depositSlip = slip.join(',');
    db_update('Rounds', 'roundId', roundId, patch);
    return m_roundGet_(roundId);
  });
}

function m_review_(roundId, decision, note) {
  note = kc_txt(note, 300, 'หมายเหตุ', false);
  return db_lock(function () {
    const r = db_find('Rounds', 'roundId', roundId);
    if (!r) fail('ไม่พบรอบเก็บเงินนี้');
    if (r.status !== 'closed') fail('รอบนี้ยังไม่ได้ปิดรอบ');
    if (decision === 'approve') db_update('Rounds', 'roundId', roundId, { status: 'reviewed', reviewedAt: kc_iso(), reviewNote: note });
    else if (decision === 'return') {
      if (!note) fail('กรุณาระบุเหตุผลที่ส่งกลับ');
      db_update('Rounds', 'roundId', roundId, { status: 'open', reviewNote: note, closedAt: '' });
    } else fail('คำสั่งไม่ถูกต้อง');
    return m_roundGet_(roundId);
  });
}

// ─── ประวัติรายคน ───────────────────────────────────────────
function m_student_(sid) {
  sid = String(sid);
  const s = db_find('Students', 'studentId', sid);
  if (!s) fail('ไม่พบนักเรียน');
  const rounds = db_all('Rounds').map(m_roundOut_), pays = db_all('Payments').filter(function (p) { return String(p.studentId) === sid; });
  const items = {}, history = [], savings = [];
  let savTotal = 0;
  rounds.forEach(function (r) {
    const rp = pays.filter(function (p) { return p.roundId === r.roundId; });
    const sv = rp.filter(function (p) { return p.itemId === MONEY_SAVINGS; })[0];
    if (sv) { savTotal += Number(sv.amount); savings.push({ roundId: r.roundId, date: r.date, amount: Number(sv.amount), total: savTotal, status: r.status }); }
    r.items.forEach(function (it) {
      if (!m_applies_(it, sid)) return;
      const a = items[it.itemId] = items[it.itemId] || { itemId: it.itemId, name: it.name, dest: it.dest, allowPartial: it.allowPartial, charged: 0, paid: 0, rows: [] };
      const paid = rp.filter(function (p) { return p.itemId === it.itemId; }).reduce(function (x, p) { return x + Number(p.amount); }, 0);
      a.charged += Number(it.amount); a.paid += paid;
      a.rows.push({ roundId: r.roundId, date: r.date, charge: Number(it.amount), paid: paid, balance: a.charged - a.paid, open: r.status === 'open' });
    });
  });
  Object.keys(items).forEach(function (k) { items[k].balance = Math.max(0, items[k].charged - items[k].paid); history.push(items[k]); });
  return { ok: true, student: { studentId: sid, no: s.no, name: kc_studentName(s), nickname: s.nickname },
    savings: savings, savingsTotal: savTotal, items: history,
    owed: history.reduce(function (a, i) { return a + i.balance; }, 0) };
}

// ภาพรวมของครู: ยอดค้างรายคนและยอดสะสม
function m_overview_() {
  const students = m_students_();
  const owing = [];
  students.forEach(function (s) {
    const l = m_student_(s.studentId);
    if (l.owed > 0) owing.push({ studentId: String(s.studentId), no: s.no, nickname: s.nickname, name: l.student.name, owed: l.owed,
      items: l.items.filter(function (i) { return i.balance > 0; }).map(function (i) { return { name: i.name, balance: i.balance }; }) });
  });
  const rounds = db_all('Rounds').map(m_roundOut_), pays = db_all('Payments');
  let savings = 0, fund = 0, forward = 0;
  rounds.forEach(function (r) { const t = m_totals_(r, pays.filter(function (p) { return p.roundId === r.roundId; })); savings += t.savings; fund += t.fund; forward += t.forward; });
  return { ok: true, owing: owing, totals: { savings: savings, fund: fund, forward: forward },
    current: (rounds.filter(function (r) { return r.status === 'open' || r.status === 'closed'; }).pop() || {}).roundId || '' };
}

// ─── เหรัญญิก ───────────────────────────────────────────────
function m_needTreasurer_(user) {
  if (user.positions.indexOf('treasurer') < 0) fail('เฉพาะเหรัญญิกของห้องเท่านั้น');
}
function m_treasurerRound_() {
  const rs = db_all('Rounds').filter(function (r) { return r.status === 'open' || r.status === 'closed'; });
  const cur = rs.length ? rs[rs.length - 1] : null;
  const list = m_roundsList_().rounds.slice(0, 6).map(function (r) { return { roundId: r.roundId, date: r.date, status: r.status, totals: r.totals, depositAmount: r.depositAmount }; });
  return Object.assign({ ok: true, history: list }, cur ? m_roundGet_(cur.roundId) : { round: null, rows: [], totals: null });
}
