// สร้างไฟล์ kc-demo.js (โหมดทดลองในเบราว์เซอร์) จากโค้ดหลังบ้านใน gas/
// ใช้: node tools/build-demo.js   (รันใหม่ทุกครั้งที่แก้ไฟล์ใน gas/)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

let gas = fs.readdirSync(path.join(root, 'gas')).filter(f => f.endsWith('.gs')).sort()
  .map(f => '// ── gas/' + f + '\n' + fs.readFileSync(path.join(root, 'gas', f), 'utf8')).join('\n');
const swap = (re, to) => { if (!re.test(gas)) throw new Error('build-demo: ไม่พบ ' + re); gas = gas.replace(re, to); };
swap(/const SPREADSHEET_ID = '[^']*';/, "const SPREADSHEET_ID = 'demo';");
swap(/const GOOGLE_CLIENT_ID = '[^']*';/, "const GOOGLE_CLIENT_ID = 'demo';");
swap(/const SCHOOL_EMAIL_DOMAINS = \[[^\]]*\];/, 'const SCHOOL_EMAIL_DOMAINS = [DOMAIN];');

const seed = fs.readFileSync(path.join(__dirname, 'demo-seed.js'), 'utf8');
const note = fs.readFileSync(path.join(__dirname, 'demo-note.jpg')).toString('base64');
const services = ['SpreadsheetApp', 'Utilities', 'CacheService', 'LockService', 'UrlFetchApp', 'DriveApp', 'PropertiesService', 'ContentService', 'Session', 'Logger'];

const bundle = 'function (G, DOMAIN) {\n' +
  services.map(s => 'var ' + s + ' = G.' + s + ';').join('\n') + '\n' +
  gas + '\n' + seed + '\n' +
  'return {\n' +
  '  handle: function (b) { DB_CACHE_ = {}; return handle(b); },\n' +
  "  seed: function () { __demoSeed(DOMAIN, '" + note + "'); }\n" +
  '};\n}';

const runtime = fs.readFileSync(path.join(__dirname, 'demo-runtime.js'), 'utf8');
if (runtime.indexOf('__GAS_BUNDLE__') < 0) throw new Error('build-demo: runtime ไม่มี __GAS_BUNDLE__');
const out = '/* ไฟล์นี้สร้างอัตโนมัติด้วย node tools/build-demo.js อย่าแก้ไขตรงนี้ */\n' +
  runtime.replace('__GAS_BUNDLE__', () => '(' + bundle + ')');
fs.writeFileSync(path.join(root, 'kc-demo.js'), out);
console.log('kc-demo.js', Math.round(out.length / 1024) + ' KB');
