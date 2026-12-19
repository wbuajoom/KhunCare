/* คุณแคร์ — เปิดโหมดทดลองเมื่อ
 *  1) ยังไม่ได้ใส่ API_URL ใน kc-config.js หรือ
 *  2) เปิดเว็บด้วย ?demo=1 (ปิดด้วย ?demo=0)
 * โหมดทดลองใช้โค้ดหลังบ้านชุดเดียวกัน แต่เก็บข้อมูลไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น
 */
(function () {
  var q = new URLSearchParams(location.search).get('demo');
  if (q === '1') localStorage.setItem('kc_demo', '1');
  if (q === '0') localStorage.removeItem('kc_demo');
  var cfg = window.KC_CONFIG || {};
  var on = localStorage.getItem('kc_demo') === '1' || (!cfg.API_URL && q !== '0');
  if (!on) return;
  document.write('<script src="kc-demo.js"><\/script>');
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.className = 'demo-badge noprint';
    b.innerHTML = 'โหมดทดลอง: ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น · <a href="#" id="kcDemoReset">เริ่มข้อมูลใหม่</a>';
    document.body.insertBefore(b, document.body.firstChild);
    document.getElementById('kcDemoReset').onclick = function (e) {
      e.preventDefault();
      if (window.KC_DEMO && window.KC_DEMO.reset) window.KC_DEMO.reset();
      location.href = 'index.html';
    };
  });
})();
