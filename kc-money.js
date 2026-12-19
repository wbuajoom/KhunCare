/* kc-money.js — ส่วนแสดงผลเรื่องเงินที่ใช้ร่วมกัน: หน้าจดเก็บเงิน (ครู/เหรัญญิก) และประวัติรายคน (ครู/นักเรียน/ผู้ปกครอง) */
(function () {
  var E = KC.esc;
  KC.baht = function (n) { return '฿' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  var B = KC.baht;
  KC.ROUND_STATUS = { open: ['กำลังเก็บ', 'info'], closed: ['รอครูตรวจรับ', 'warn'], reviewed: ['ครูตรวจรับแล้ว', 'ok'] };

  // ── ประวัติรายคน ──────────────────────────────────────────
  KC.ledger = function (d) {
    var h = '<div class="grid2"><div class="kpi"><div class="small muted">เงินออมสะสม</div><b style="color:#1d4ed8">' + B(d.savingsTotal) + '</b></div>' +
      '<div class="kpi"><div class="small muted">ยอดค้างจ่าย</div><b style="color:' + (d.owed ? '#b91c1c' : '#15803d') + '">' + (d.owed ? B(d.owed) : 'ไม่มี') + '</b></div></div>';
    h += '<div class="card stack"><h2>รายการที่เรียกเก็บ</h2>';
    if (!d.items.length) h += '<div class="empty">ยังไม่มีรายการเรียกเก็บ</div>';
    d.items.forEach(function (it) {
      h += '<div><div class="between"><b>' + E(it.name) + '</b>' + (it.balance ? '<span class="chip bad">ค้าง ' + B(it.balance) + '</span>' : '<span class="chip ok">จ่ายครบ</span>') + '</div>' +
        '<div class="t2">' + (it.dest === 'forward' ? 'เงินส่งต่อ' : 'เงินห้อง') + (it.allowPartial ? ' · จ่ายเป็นงวดได้' : '') + ' · เรียกเก็บรวม ' + B(it.charged) + ' · จ่ายแล้ว ' + B(it.paid) + '</div>' +
        '<div class="list" style="margin-top:4px">' + it.rows.map(function (r) {
          return '<div class="item small" style="padding:8px 0"><div class="grow">' + E(KC.fmtDate(r.date, true)) + (r.open ? ' <span class="chip info">กำลังเก็บ</span>' : '') + '</div><div>เรียก ' + B(r.charge) + '</div><div style="min-width:84px;text-align:right">' + (r.paid ? '<b style="color:#15803d">จ่าย ' + B(r.paid) + '</b>' : '<span class="muted">ยังไม่จ่าย</span>') + '</div></div>';
        }).join('') + '</div></div>';
    });
    h += '</div><div class="card stack"><h2>ประวัติเงินออม</h2>';
    if (!d.savings.length) h += '<div class="empty">ยังไม่มีรายการฝาก</div>';
    else h += '<div class="list">' + d.savings.slice().reverse().map(function (r) {
      return '<div class="item small" style="padding:8px 0"><div class="grow">' + E(KC.fmtDate(r.date, true)) + '</div><div><b>+' + B(r.amount) + '</b></div><div style="min-width:90px;text-align:right" class="muted">สะสม ' + B(r.total) + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="t2">ยอดนี้เป็นบันทึกการเก็บของห้อง ยอดจริงให้ยึดตามสมุดบัญชีธนาคารของโรงเรียน</div></div>';
    return h;
  };

  // ── หน้าจดเก็บเงินรายคน ───────────────────────────────────
  // cfg: { act:{ get, pay, close }, extra: function(view) -> html ต่อท้าย (ปุ่มตรวจรับของครู), after: function(view, root) }
  KC.collect = function (root, cfg, view) {
    var S = { v: view, skip: {}, q: '' };
    function open() { return S.v.round.status === 'open'; }
    function post(entries) {
      return KC.api(cfg.act.pay, { roundId: S.v.round.roundId, entries: entries }).then(function (v) { S.v = v; render(); }, function (e) { KC.toast(e.message, true); render(); });
    }
    function render() {
      var v = S.v, r = v.round, t = v.totals, can = open();
      var st = KC.ROUND_STATUS[r.status];
      var scroll = window.scrollY;
      var h = '<div class="card stack"><div class="between"><div><h2>เก็บเงินวันที่ ' + E(KC.fmtDate(r.date, true)) + '</h2><div class="t2">' + r.items.map(function (i) { return E(i.name) + ' ' + B(i.amount); }).join(' · ') + (r.items.length ? '' : 'เงินออมอย่างเดียว') + '</div></div><span class="chip ' + st[1] + '">' + st[0] + '</span></div>' +
        '<div class="grid3"><div class="kpi"><div class="small muted">เงินออม</div><b style="font-size:20px;color:#1d4ed8">' + B(t.savings) + '</b></div>' +
        '<div class="kpi"><div class="small muted">เงินห้อง</div><b style="font-size:20px">' + B(t.fund) + '</b></div>' +
        '<div class="kpi"><div class="small muted">เงินส่งต่อ</div><b style="font-size:20px">' + B(t.forward) + '</b></div></div>';
      if (r.reviewNote && can) h += '<div class="banner warn"><b>ครูส่งกลับให้แก้</b><br>' + E(r.reviewNote) + '</div>';
      if (can) {
        h += '<div class="row"><button class="btn sm" id="allSame">ทุกคนฝากเท่าเดิม</button>' + r.items.map(function (i) {
          return '<button class="btn sm" data-all="' + E(i.itemId) + '">' + E(i.name) + ' จ่ายครบทุกคน</button>';
        }).join('') + '</div>';
      }
      h += '<input class="in" id="q" type="search" placeholder="ค้นหาชื่อหรือเลขที่" value="' + E(S.q) + '"></div>';
      var q = S.q.trim();
      var rows = v.rows.filter(function (x) { return !q || (x.name + ' ' + x.nickname + ' ' + x.no).indexOf(q) >= 0; });
      h += '<div class="card flush list">' + rows.map(function (x) { return row(x, can); }).join('') + '</div>';
      if (r.status !== 'open') h += depositCard(r, t);
      else h += '<button class="btn primary lg block" id="close">ปิดรอบและบันทึกการนำฝาก</button>';
      if (cfg.extra) h += cfg.extra(v);
      root.innerHTML = h;
      window.scrollTo(0, scroll);
      bind();
    }
    function row(x, can) {
      var h = '<div class="item" style="padding:12px 14px;align-items:stretch;flex-direction:column;gap:8px" data-sid="' + E(x.studentId) + '">' +
        '<div class="row" style="flex-wrap:nowrap;gap:10px"><span class="avatar">' + E(x.no) + '</span><div class="grow" style="min-width:0"><b>' + E(x.nickname || x.name) + '</b><div class="t2">' + E(x.name) + '</div></div></div>';
      var sv = x.savings;
      h += '<div class="row" style="flex-wrap:nowrap;gap:6px"><span class="small muted" style="min-width:44px">ฝากออม</span>' +
        '<input class="in sv" type="number" inputmode="numeric" min="0" step="1" placeholder="กรอกเลข" style="flex:1;min-width:0" value="' + (sv === null ? '' : sv) + '"' + (can ? '' : ' disabled') + '>' +
        (can ? '<button class="btn sm same" ' + (x.savingsPrev ? '' : 'disabled') + '>เท่าเดิม' + (x.savingsPrev ? ' ' + B(x.savingsPrev) : '') + '</button><button class="btn sm skip' + (sv === null && S.skip[x.studentId] ? ' soft' : '') + '">ไม่ฝาก</button>' : '') + '</div>';
      Object.keys(x.items).forEach(function (id) {
        var c = x.items[id], it = S.v.round.items.filter(function (i) { return i.itemId === id; })[0];
        var full = c.paid >= c.due, part = c.paid > 0 && !full;
        h += '<div data-item="' + E(id) + '" style="display:flex;flex-direction:column;gap:6px;border-top:1px dashed #e2e8f0;padding-top:8px"><div class="between small" style="gap:6px;flex-wrap:nowrap"><div style="min-width:0"><b>' + E(it.name) + '</b> ต้องจ่าย ' + B(c.due) + (c.carry ? ' <span class="muted">(ค้างยกมา ' + B(c.carry) + ')</span>' : '') + '</div>' +
          (full ? '<span class="chip ok">จ่ายแล้ว</span>' : part ? '<span class="chip warn">จ่ายแล้ว ' + B(c.paid) + ' · ค้าง ' + B(c.balance) + '</span>' : !can ? '<span class="chip bad">ค้าง ' + B(c.balance) + '</span>' : '') + '</div>';
        if (can) {
          h += '<div class="row" style="gap:6px;justify-content:flex-end">';
          if (!full) h += (it.allowPartial ? '<input class="in pa" type="number" inputmode="numeric" min="0" style="width:96px;min-height:36px" placeholder="งวดนี้"><button class="btn sm partial">รับ</button>' : '') + '<button class="btn sm soft fullpay">จ่ายครบ ' + B(c.due) + '</button>';
          if (c.paid > 0) h += '<button class="btn sm clr">ล้าง</button>';
          h += '</div>';
        }
        h += '</div>';
      });
      return h + '</div>';
    }
    function depositCard(r, t) {
      var diff = (r.depositAmount === null ? 0 : r.depositAmount) - t.expectedDeposit;
      return '<div class="card stack"><h2>การนำฝาก</h2><div class="grid2"><div class="kpi"><div class="small muted">ควรนำฝาก (เงินออม)</div><b style="font-size:20px">' + B(t.expectedDeposit) + '</b></div>' +
        '<div class="kpi"><div class="small muted">นำฝากจริง</div><b style="font-size:20px">' + B(r.depositAmount) + '</b></div></div>' +
        (diff ? '<div class="banner warn">ยอดนำฝากต่างจากที่เก็บได้ ' + B(Math.abs(diff)) + (diff > 0 ? ' (เกิน)' : ' (ขาด)') + '</div>' : '<div class="banner info">ยอดนำฝากตรงกับเงินออมที่เก็บได้</div>') +
        '<div class="small">วันที่นำฝาก ' + E(KC.fmtDate(r.depositDate, true)) + ' · โดย ' + E(r.closedBy) + (r.depositNote ? '<br>หมายเหตุ: ' + E(r.depositNote) : '') + '</div>' +
        (r.depositSlip.length ? '<div class="row">' + r.depositSlip.map(function (f, i) { return '<button class="btn sm" data-slip="' + E(f) + '">ดูใบนำฝาก ' + (i + 1) + '</button>'; }).join('') + '</div>' : '<div class="t2">ไม่ได้แนบใบนำฝาก</div>') + '</div>';
    }
    function bind() {
      var q = KC.$('#q', root);
      q.oninput = function () { S.q = q.value; var pos = q.selectionStart; render(); var n = KC.$('#q', root); n.focus(); n.setSelectionRange(pos, pos); };
      KC.$$('[data-slip]', root).forEach(function (b) { b.onclick = function () { KC.openFile(b.dataset.slip); }; });
      if (cfg.after) cfg.after(S.v, root, function (v) { S.v = v; render(); });
      if (!open()) return;
      var rowOf = function (el) { var d = el.closest('[data-sid]'); return S.v.rows.filter(function (x) { return x.studentId === d.dataset.sid; })[0]; };
      var itemOf = function (el) { return el.closest('[data-item]').dataset.item; };
      KC.$$('.sv', root).forEach(function (i) { i.onchange = function () {
        var x = rowOf(i); if (i.value === '') { delete S.skip[x.studentId]; return post([{ itemId: 'savings', studentId: x.studentId, amount: 0 }]); }
        post([{ itemId: 'savings', studentId: x.studentId, amount: Number(i.value) }]);
      }; });
      KC.$$('.same', root).forEach(function (b) { b.onclick = function () { var x = rowOf(b); post([{ itemId: 'savings', studentId: x.studentId, amount: x.savingsPrev }]); }; });
      KC.$$('.skip', root).forEach(function (b) { b.onclick = function () { var x = rowOf(b); S.skip[x.studentId] = true; post([{ itemId: 'savings', studentId: x.studentId, amount: 0 }]); }; });
      KC.$$('.fullpay', root).forEach(function (b) { b.onclick = function () { var x = rowOf(b), id = itemOf(b); post([{ itemId: id, studentId: x.studentId, amount: x.items[id].due }]); }; });
      KC.$$('.clr', root).forEach(function (b) { b.onclick = function () { var x = rowOf(b); post([{ itemId: itemOf(b), studentId: x.studentId, amount: 0 }]); }; });
      KC.$$('.partial', root).forEach(function (b) { b.onclick = function () {
        var x = rowOf(b), id = itemOf(b), inp = KC.$('.pa', b.parentNode), add = Number(inp.value);
        if (!(add > 0)) return KC.toast('กรอกยอดที่รับในงวดนี้', true);
        post([{ itemId: id, studentId: x.studentId, amount: x.items[id].paid + add }]);
      }; });
      KC.$('#allSame', root).onclick = function () {
        var e = S.v.rows.filter(function (x) { return x.savings === null && x.savingsPrev > 0; }).map(function (x) { return { itemId: 'savings', studentId: x.studentId, amount: x.savingsPrev }; });
        if (!e.length) return KC.toast('ไม่มีคนที่ยังไม่ได้กรอกและเคยฝากไว้');
        post(e);
      };
      KC.$$('[data-all]', root).forEach(function (b) { b.onclick = function () {
        var id = b.dataset.all, it = S.v.round.items.filter(function (i) { return i.itemId === id; })[0];
        var e = S.v.rows.filter(function (x) { return x.items[id] && x.items[id].paid < x.items[id].due && (it.allowPartial || x.items[id].paid === 0); })
          .map(function (x) { return { itemId: id, studentId: x.studentId, amount: x.items[id].due }; });
        if (!e.length) return KC.toast('ทุกคนจ่ายครบแล้ว');
        post(e);
      }; });
      KC.$('#close', root).onclick = closeForm;
    }
    function closeForm() {
      var t = S.v.totals, slips = [];
      KC.modal('<h2>ปิดรอบและบันทึกการนำฝาก</h2>' +
        '<div class="banner info small">เงินออมที่เก็บได้ <b>' + B(t.savings) + '</b> (' + t.savingsCount + ' คน) · เงินห้อง ' + B(t.fund) + ' · เงินส่งต่อ ' + B(t.forward) + '</div>' +
        '<label class="small muted">ยอดที่นำฝากธนาคารจริง (บาท)</label><input class="in" id="dep" type="number" inputmode="decimal" min="0" value="' + t.savings + '">' +
        '<label class="small muted">วันที่นำฝาก</label><input class="in" id="dd" type="date" value="' + KC.today() + '">' +
        '<label class="small muted">หมายเหตุ (ถ้ามี)</label><input class="in" id="dn" maxlength="300" placeholder="เช่น ยอดต่างเพราะ…">' +
        '<div class="row" id="th"></div><label class="btn soft block">ถ่าย/เลือกรูปใบนำฝาก<input type="file" class="sr-only" id="pk" accept="image/*,application/pdf" multiple></label>' +
        '<div class="row" style="justify-content:flex-end"><button class="btn" data-close>ยกเลิก</button><button class="btn primary" id="ok">ปิดรอบ</button></div>', function (m, close) {
        function th() { KC.$('#th', m).innerHTML = slips.map(function (f) { return '<span class="chip info">' + E(f.name.slice(0, 18)) + '</span>'; }).join(''); }
        KC.$('#pk', m).onchange = function (e) {
          Promise.all(Array.prototype.slice.call(e.target.files).slice(0, 4 - slips.length).map(function (f) { return KC.readFile(f, 1600); }))
            .then(function (r) { slips = slips.concat(r); th(); }, function (er) { KC.toast(er.message, true); });
        };
        KC.$('#ok', m).onclick = function () {
          var dep = Number(KC.$('#dep', m).value);
          if (!(dep >= 0)) return KC.toast('กรอกยอดนำฝาก', true);
          KC.busy(KC.$('#ok', m), function () {
            return KC.api(cfg.act.close, { roundId: S.v.round.roundId, depositAmount: dep, depositDate: KC.$('#dd', m).value, depositNote: KC.$('#dn', m).value, slips: slips });
          }, 'ปิดรอบแล้ว').then(function (v) { close(); S.v = v; render(); if (cfg.onClosed) cfg.onClosed(v); }, function () {});
        };
      });
    }
    render();
    return { update: function (v) { S.v = v; render(); } };
  };
})();
