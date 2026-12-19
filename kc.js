/* คุณแคร์ — สคริปต์กลางของทุกหน้า
 * - KC.api(action, body)  เรียกหลังบ้าน (แนบ session token ให้เอง)
 * - KC.guard(role)        ตรวจว่าล็อกอินด้วยบทบาทที่ถูกต้อง ไม่ใช่ก็พาไปหน้าเข้าสู่ระบบ
 * - KC.teacherNav / KC.mobileTop / KC.pillNav  แถบเมนู
 * - ตัวช่วย: esc, fmtDate, toast, modal, compressImage, openFile
 */
(function () {
  var cfg = window.KC_CONFIG || {};
  var KC = window.KC = {};
  var LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#1d4ed8"/><path d="M16 25s-8-4.8-8-10.5A4.5 4.5 0 0 1 16 12a4.5 4.5 0 0 1 8 2.5C24 20.2 16 25 16 25z" fill="#fff"/><path d="M12.6 15.6l2.4 2.4 4.4-4.4" stroke="#1d4ed8" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  KC.LOGO = LOGO;

  var ICON = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    tt: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    hw: 'M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM4 17a3 3 0 0 1 3-3h12',
    gr: 'M4 20V10M10 20V4M16 20v-7M21 20H2',
    more: 'M4 8h16M4 16h16',
    rep: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
    check: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4',
    clock: 'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    done: 'M20 6 9 17l-5-5',
    out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    back: 'm15 18-6-6 6-6',
    chev: 'm9 18 6-6-6-6',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'
  };
  KC.icon = function (k, size) {
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICON[k] + '"/></svg>';
  };

  /* ── ตัวช่วยทั่วไป ── */
  KC.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  KC.$ = function (sel, root) { return (root || document).querySelector(sel); };
  KC.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var TH_D = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  KC.TH_DAYS = ['', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
  KC.fmtDate = function (iso, withDow) {
    if (!iso) return '—';
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
    if (isNaN(d)) return String(iso);
    return (withDow ? TH_D[d.getDay()] + ' ' : '') + d.getDate() + ' ' + TH_M[d.getMonth()];
  };
  KC.fmtTime = function (iso) { var m = /T(\d{2}:\d{2})/.exec(String(iso || '')); return m ? m[1] : ''; };
  KC.today = function () {
    var d = new Date(Date.now() + 7 * 3600000);
    return d.toISOString().slice(0, 10);
  };
  KC.addDays = function (iso, n) {
    var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
  };
  KC.dow = function (iso) { var g = new Date(iso + 'T12:00:00Z').getUTCDay(); return g === 0 ? 7 : g; };
  KC.param = function (k) { return new URLSearchParams(location.search).get(k) || ''; };
  // ตำแหน่งผู้รับผิดชอบในห้อง (ต้องตรงกับ KC_POSITIONS ใน gas/Db.gs)
  KC.POSITIONS = {
    head: { label: 'หัวหน้าห้อง', recorder: true, duty: 'ดูแลภาพรวมของห้อง ประสานครูที่ปรึกษา และบันทึกการบ้านจากคาบ' },
    deputy: { label: 'รองหัวหน้าห้อง', recorder: true, duty: 'ช่วยหัวหน้าห้อง และบันทึกการบ้านแทนเมื่อหัวหน้าไม่อยู่' },
    secretary: { label: 'เลขานุการ', recorder: true, duty: 'จดบันทึกประชุมและประกาศของห้อง และบันทึกการบ้านจากคาบ' },
    academic: { label: 'ฝ่ายวิชาการ', recorder: true, duty: 'ติดตามงานและการบ้านของเพื่อน และบันทึกการบ้านจากคาบ' },
    treasurer: { label: 'เหรัญญิก', recorder: false, duty: 'ดูแลเงินห้อง เก็บและจดรายรับรายจ่าย (ระบบเงินห้องอยู่ในระยะถัดไป)' },
    activity: { label: 'ฝ่ายกิจกรรม', recorder: false, duty: 'ประสานกิจกรรมของห้องและโรงเรียน' },
    discipline: { label: 'สารวัตรนักเรียน', recorder: false, duty: 'ดูแลระเบียบวินัยและความเรียบร้อยของห้อง' },
    work: { label: 'ฝ่ายการงาน', recorder: false, duty: 'ดูแลความสะอาดและเวรประจำวันของห้อง' }
  };
  KC.posChips = function (list, cls) {
    return (list || []).map(function (k) { return KC.POSITIONS[k] ? ' <span class="chip ' + (cls || 'info') + '">' + KC.esc(KC.POSITIONS[k].label) + '</span>' : ''; }).join('');
  };
  KC.initial = function (s) { s = String(s || '').replace(/^(ด\.ช\.|ด\.ญ\.|นาย|นางสาว|นาง)\s*/, ''); return s.slice(0, 4); };
  KC.stateChip = function (state, label) {
    var cls = { confirmed: 'ok', submitted: 'warn', returned: 'bad', overdue: 'bad', todo: 'grey' }[state] || 'grey';
    return '<span class="chip ' + cls + '">' + KC.esc(label) + '</span>';
  };
  KC.subjectBadge = function (code, name, color) {
    var bg = color || '#dbeafe';
    return '<span class="badge" style="background:' + KC.esc(bg) + '">' + KC.esc(String(name || code || '?').replace(/^[เแโใไ]/, '').replace(/^ภาษา(?=.)/, '').slice(0, 1)) + '</span>';
  };

  KC.toast = function (msg, isErr) {
    var t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, isErr ? 4500 : 2600);
  };

  KC.modal = function (html, onMount) {
    var bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(bg);
    var close = function () { bg.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-close]')) close(); });
    var first = bg.querySelector('input,textarea,select,button');
    if (first) first.focus();
    if (onMount) onMount(bg.querySelector('.modal'), close);
    return close;
  };

  /* ── การเข้าระบบ ── */
  var TK = 'kc_token', UK = 'kc_user';
  KC.user = function () { try { return JSON.parse(localStorage.getItem(UK) || 'null'); } catch (e) { return null; } };
  KC.setSession = function (token, user) { localStorage.setItem(TK, token); localStorage.setItem(UK, JSON.stringify(user)); };
  KC.clearSession = function () { localStorage.removeItem(TK); localStorage.removeItem(UK); };
  KC.homeFor = function (role) { return { teacher: 'dashboard.html', student: 's-home.html', parent: 'p-home.html' }[role] || 'index.html'; };

  KC.guard = function (role) {
    var u = KC.user();
    if (!u || !localStorage.getItem(TK) || (role && u.role !== role)) {
      location.replace('index.html' + (u && u.role !== role ? '' : '?next=' + encodeURIComponent(location.pathname.split('/').pop())));
      throw new Error('redirect');
    }
    return u;
  };

  KC.logout = function () {
    var token = localStorage.getItem(TK);
    KC.clearSession();
    if (token && cfg.API_URL) {
      try { fetch(cfg.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, keepalive: true, body: JSON.stringify({ action: 'logout', token: token }) }); } catch (e) {}
    }
    location.href = 'index.html';
  };

  /* ── เรียกหลังบ้าน ── */
  KC.api = function (action, body) {
    body = Object.assign({ action: action }, body || {});
    if (!body.token && localStorage.getItem(TK)) body.token = localStorage.getItem(TK);
    if (window.KC_DEMO) return window.KC_DEMO(body).then(after);
    if (!cfg.API_URL) return Promise.reject(new Error('ยังไม่ได้ตั้งค่า API_URL ใน kc-config.js'));
    return fetch(cfg.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }, function () { throw new Error('เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'); })
      .then(after);
    function after(res) {
      if (res && res.error === 'Unauthorized' && body.token) {
        KC.clearSession();
        location.replace('index.html?expired=1');
        throw new Error('หมดเวลาการเข้าระบบ');
      }
      if (!res || !res.ok) throw new Error((res && res.error) || 'เกิดข้อผิดพลาด');
      return res;
    }
  };

  // ปุ่มที่กดแล้วรอผล: ปิดปุ่มระหว่างรอ แสดงข้อผิดพลาดเป็น toast
  KC.busy = function (btn, promiseFn, okMsg) {
    if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.innerHTML = 'กำลังบันทึก…'; }
    return Promise.resolve().then(promiseFn).then(function (r) {
      if (okMsg) KC.toast(okMsg);
      return r;
    }).catch(function (e) {
      KC.toast(e.message || String(e), true);
      throw e;
    }).finally(function () {
      if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
    });
  };

  KC.fail = function (el, e) {
    if (e && e.message === 'redirect') return;
    el.innerHTML = '<div class="card empty">' + KC.esc((e && e.message) || 'โหลดข้อมูลไม่สำเร็จ') + '<div style="margin-top:10px"><button class="btn" onclick="location.reload()">ลองใหม่</button></div></div>';
  };

  /* ── แถบเมนู ── */
  KC.teacherNav = function (active) {
    var items = [['dashboard', 'ภาพรวม'], ['timetable', 'ตารางเรียน'], ['homework', 'สมุดการบ้าน'],
      ['students', 'นักเรียน &amp; ผู้ปกครอง'], ['money', 'เงินห้อง'], ['duties', 'งานตำแหน่ง'], ['links', 'ลิงก์ครูผู้สอน'], ['settings', 'ตั้งค่า']];
    var h = '<header class="topbar"><a class="brand" href="dashboard.html">' + LOGO + 'คุณแคร์</a><nav class="tabs" aria-label="เมนูหลัก">';
    items.forEach(function (it) {
      h += '<a href="' + it[0] + '.html"' + (it[0] === active ? ' class="on" aria-current="page"' : '') + '>' + it[1] + '</a>';
    });
    h += '</nav><span class="termchip" id="kcTerm">ภาคเรียน …</span><button class="iconbtn" title="ออกจากระบบ" aria-label="ออกจากระบบ" onclick="KC.logout()">' + KC.icon('out') + '</button></header>';
    document.body.insertAdjacentHTML('afterbegin', h);
    teacherPill(active);
  };
  // เมนูลอยด้านล่างสำหรับครูบนมือถือ (จอกว้างซ่อนไว้ ใช้แถบเมนูด้านบนแทน)
  function teacherPill(active) {
    var main = [['dashboard', 'ภาพรวม', 'home'], ['timetable', 'ตารางเรียน', 'tt'], ['homework', 'การบ้าน', 'hw'], ['students', 'นักเรียน', 'users']];
    var h = '<nav class="pill-nav t-only" aria-label="เมนู">';
    main.forEach(function (it) {
      var on = it[0] === active;
      h += '<a href="' + it[0] + '.html"' + (on ? ' class="on" aria-current="page"' : '') + '>' + KC.icon(it[2], on ? 22 : 20) + it[1] + '</a>';
    });
    var moreOn = main.every(function (it) { return it[0] !== active; });
    h += '<button type="button" id="kcMore"' + (moreOn ? ' class="on"' : '') + '>' + KC.icon('more', moreOn ? 22 : 20) + (moreOn ? 'เพิ่มเติม' : 'เพิ่มเติม') + '</button></nav>';
    document.body.insertAdjacentHTML('beforeend', h);
    document.getElementById('kcMore').onclick = function () {
      var row = function (href, t, sub) { return '<a class="item" href="' + href + '" style="padding:12px 4px"><div class="grow"><div class="t1">' + t + '</div><div class="t2">' + sub + '</div></div>' + KC.icon('chev') + '</a>'; };
      KC.modal('<h2>เมนูเพิ่มเติม</h2><div class="list" style="margin:8px 0">' +
        row('money.html', 'เงินห้องและเงินออม', 'เปิดรอบเก็บเงิน ตรวจยอดนำฝาก ดูประวัติรายคน') + row('duties.html', 'งานประจำตำแหน่ง', 'กำหนดงานและดูรายงานของตัวแทนห้อง') + row('links.html', 'ลิงก์ครูผู้สอน', 'คัดลอกและส่งลิงก์ให้ครูแต่ละวิชา') + row('settings.html', 'ตั้งค่า', 'ชื่อห้อง ภาคเรียน และเวลาคาบ') +
        '</div><button class="btn danger block" onclick="KC.logout()">ออกจากระบบ</button><button class="btn block" data-close style="margin-top:8px">ปิด</button>', function () {});
    };
  }
  // มือถือ: ปุ่มกลับจากรายละเอียด (แผงรายละเอียดเต็มจอแทนที่รายการ)
  KC.backBar = function (panelEl, onBack) {
    var b = document.createElement('button');
    b.className = 'btn sm m-only'; b.type = 'button'; b.style.marginBottom = '8px'; b.innerHTML = KC.icon('back', 16) + ' กลับรายการ';
    b.onclick = onBack;
    panelEl.insertBefore(b, panelEl.firstChild);
    window.scrollTo(0, 0);
  };
  KC.setTerm = function (term) { var el = document.getElementById('kcTerm'); if (el && term) el.textContent = 'ภาคเรียน ' + term; };

  KC.mobileTop = function (role, right) {
    var chip = { parent: 'ผู้ปกครอง', subject: 'ครูผู้สอน' }[role];
    var home = { student: 's-home.html', parent: 'p-home.html' }[role] || '#';
    var h = '<header class="m-top"><a class="brand" href="' + home + '">' + LOGO + 'คุณแคร์' + (chip ? '<span class="rolechip">' + chip + '</span>' : '') + '</a>';
    h += right || (role === 'subject' ? '' : '<button class="iconbtn" aria-label="ออกจากระบบ" title="ออกจากระบบ" onclick="KC.logout()">' + KC.icon('out') + '</button>');
    h += '</header>';
    document.body.classList.add('mobile');
    document.body.insertAdjacentHTML('afterbegin', h);
  };

  var PILL = {
    student: [['s-home', 'หน้าแรก', 'home'], ['s-timetable', 'ตารางเรียน', 'tt'], ['s-homework', 'การบ้าน', 'hw'], ['s-more', 'เพิ่มเติม', 'more']],
    parent: [['p-home', 'หน้าแรก', 'home'], ['p-homework', 'การบ้าน', 'hw'], ['p-timetable', 'ตารางเรียน', 'tt'], ['p-more', 'เพิ่มเติม', 'more']]
  };
  KC.pillNav = function (role, active) {
    var h = '<nav class="pill-nav" aria-label="เมนู">';
    PILL[role].forEach(function (it) {
      var on = it[0] === active;
      h += '<a href="' + it[0] + '.html"' + (on ? ' class="on" aria-current="page"' : '') + '>' + KC.icon(it[2], on ? 22 : 20) + KC.esc(it[1]) + '</a>';
    });
    document.body.insertAdjacentHTML('beforeend', h + '</nav>');
  };

  // QR เป็น SVG (ต้องโหลด assets/qrcode-generator.min.js ในหน้านั้น)
  KC.qrSvg = function (text, size) {
    try {
      var q = qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), d = [];
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d.push('M' + c + ' ' + r + 'h1v1h-1z');
      return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" width="' + (size || 120) + '" height="' + (size || 120) + '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d.join('') + '" fill="#0f172a"/></svg>';
    } catch (e) { return ''; }
  };
  // ที่อยู่ของเว็บนี้ (โฟลเดอร์เดียวกับหน้าปัจจุบัน)
  KC.baseUrl = function () { return location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''); };

  /* ── รูปและไฟล์ ── */
  // ย่อรูปให้ด้านยาวไม่เกิน maxSide แล้วแปลงเป็น JPEG (ไฟล์ PDF ส่งตามเดิม)
  KC.readFile = function (file, maxSide) {
    return new Promise(function (resolve, reject) {
      if (file.size > 15 * 1024 * 1024) return reject(new Error('ไฟล์ใหญ่เกินไป'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('อ่านไฟล์ไม่ได้')); };
      fr.onload = function () {
        if (file.type === 'application/pdf') {
          if (file.size > 5 * 1024 * 1024) return reject(new Error('ไฟล์ PDF ต้องไม่เกิน 5 MB'));
          return resolve({ name: file.name, dataUrl: fr.result });
        }
        if (!/^image\//.test(file.type)) return reject(new Error('รองรับเฉพาะรูปภาพหรือ PDF'));
        var img = new Image();
        img.onload = function () {
          var s = Math.min(1, (maxSide || 1600) / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve({ name: file.name, dataUrl: c.toDataURL('image/jpeg', 0.82) });
        };
        img.onerror = function () { reject(new Error('เปิดรูปไม่ได้')); };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };

  // เปิดไฟล์หลักฐาน (หลังบ้านตรวจสิทธิ์ก่อนส่งไฟล์มา)
  KC.openFile = function (fileId, extra) {
    var action = extra && extra.k ? 'subjectFile' : 'file';
    KC.api(action, Object.assign({ fileId: fileId }, extra || {})).then(function (r) {
      var isPdf = /^data:application\/pdf/.test(r.dataUrl);
      KC.modal('<div class="between"><b>' + KC.esc(r.name) + '</b><button class="btn sm" data-close>ปิด</button></div>' +
        (isPdf ? '<iframe title="ไฟล์ PDF" src="' + r.dataUrl + '" style="width:100%;height:70vh;border:0"></iframe>'
               : '<img alt="หลักฐาน" src="' + r.dataUrl + '" style="width:100%;border-radius:10px">'));
    }).catch(function (e) { KC.toast(e.message, true); });
  };

  // ช่องเซ็นชื่อด้วยนิ้ว/เมาส์ ; คืน { clear, dataUrl, empty }
  KC.sigPad = function (canvas) {
    var ctx = canvas.getContext('2d'), drawing = false, used = false;
    function size() {
      var r = canvas.getBoundingClientRect();
      canvas.width = r.width * 2; canvas.height = r.height * 2;
      ctx.scale(2, 2); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#1e3a8a';
    }
    size();
    function pos(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    canvas.addEventListener('pointerdown', function (e) { drawing = true; used = true; canvas.setPointerCapture(e.pointerId); var p = pos(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    canvas.addEventListener('pointermove', function (e) { if (!drawing) return; var p = pos(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    canvas.addEventListener('pointerup', function () { drawing = false; });
    return {
      clear: function () { ctx.clearRect(0, 0, canvas.width, canvas.height); used = false; },
      empty: function () { return !used; },
      dataUrl: function () { return canvas.toDataURL('image/png'); }
    };
  };
})();
