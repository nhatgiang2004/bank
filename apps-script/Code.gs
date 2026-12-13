/**
 * WEB APP DỊCH VỤ TIẾT KIỆM - BĐ THIỆU HOÁ
 * Backend Google Apps Script, đọc/ghi trực tiếp vào Google Sheet
 * "CÁC DỊCH VỤ TIẾT KIỆM_THIỆU HOÁ 2024".
 *
 * Cài đặt: xem file HUONG_DAN.md
 */

// ===== CẤU HÌNH =====
const APP_VERSION = '1.16.1';   // phải trùng APP_VERSION trong Index.html
// Mặc định dùng Sheet chứa script (mở từ Tiện ích mở rộng → Apps Script).
// Nếu tạo script riêng: Cài đặt dự án → Thuộc tính tập lệnh → thêm SPREADSHEET_ID = <mã Sheet>.
// Không ghi mã Sheet vào code vì repo GitHub để công khai.
const UPLOAD_FOLDER_NAME = 'WEBAPP_HO_SO_VAY';   // thư mục Drive lưu ảnh hồ sơ vay
const SESSION_HOURS = 12;          // không tick "Ghi nhớ đăng nhập"
const REMEMBER_DAYS = 30;          // có tick "Ghi nhớ đăng nhập"

// Các bảng dạng danh mục: tên sheet -> cột khoá, module phân quyền
const TABLES = {
  DATAS_TKBD:    { key: 'ID', module: 'PHÁT SINH TKBD' },
  TKBD_DATA_KM:  { key: 'ID', module: 'QUÀ TẶNG TKBD' },
  DSNV:          { key: 'MNV', module: 'DANH SÁCH NHÂN VIÊN' },
  CHUONG_TRINH:  { key: 'Tên chương trình', module: 'CHƯƠNG TRÌNH QUÀ TẶNG' },
  TKBD_QUA_TANG: { key: 'Tên quà tặng', module: 'DANH MỤC QUÀ TẶNG' },
  DM_VAYCAMCO:   { key: 'Loại hồ sơ', module: 'DANH MỤC VAY CẦM CỐ', skip: ['Ảnh mẫu'] },
  DM_VAYHUUTRI:  { key: 'Loại hồ sơ', module: 'DANH MỤC VAY HƯU TRÍ', skip: ['Ảnh mẫu'] },
  Thang_gui:     { key: 'Kỳ hạn', module: 'BẢNG LÃI SUẤT' },
};
const LOANS = {
  camco:  { head: 'TH_VAYCAMCO',  detail: 'CT_VAYCAMCO',  dm: 'DM_VAYCAMCO',  module: 'VAY CẦM CỐ' },
  huutri: { head: 'TH_VAYHUUTRI', detail: 'CT_VAYHUUTRI', dm: 'DM_VAYHUUTRI', module: 'VAY HƯU TRÍ' },
};
const ALL_MODULES = ['PHÁT SINH TKBD', 'QUÀ TẶNG TKBD', 'BÁO CÁO QUÀ TẶNG', 'VAY CẦM CỐ', 'VAY HƯU TRÍ',
  'DASHBOARD', 'DANH SÁCH NHÂN VIÊN', 'CHƯƠNG TRÌNH QUÀ TẶNG', 'DANH MỤC QUÀ TẶNG',
  'DANH MỤC VAY CẦM CỐ', 'DANH MỤC VAY HƯU TRÍ', 'BẢNG LÃI SUẤT', 'MẪU PHIẾU NHẬN QUÀ', 'CẤU HÌNH CHUNG'];

// ===== WEB =====
// Địa chỉ giao diện trên GitHub Pages. Đổi bằng Script Property PAGES_URL nếu cần.
const PAGES_URL_DEFAULT = 'https://nhatgiang2004.github.io/bank/';
function pagesUrl_() { return PropertiesService.getScriptProperties().getProperty('PAGES_URL') || PAGES_URL_DEFAULT; }

/**
 * Mở link /exec:
 *  - Nếu dự án Apps Script có file Index.html: chạy giao diện ngay tại đây (như trước).
 *  - Nếu không có (chỉ dùng GitHub): hiện trang chuyển sang giao diện GitHub Pages. Link /exec khi đó chỉ là máy chủ dữ liệu.
 */
function doGet(e) {
  // Kiểm tra nhanh máy chủ: mở <link /exec>?fn=ping trên trình duyệt sẽ thấy phiên bản Code.gs đang chạy
  if (e && e.parameter && e.parameter.fn === 'ping') return ContentService.createTextOutput(JSON.stringify({ ok: true, data: ping() })).setMimeType(ContentService.MimeType.JSON);
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Dịch vụ Tiết kiệm - BĐ Thiệu Hoá')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    const url = pagesUrl_();
    const v = e && e.parameter && e.parameter.v ? '#' + encodeURIComponent(e.parameter.v) : '';
    const safe = String(url + v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:system-ui,sans-serif;background:#f5f6f8;margin:0;display:grid;place-items:center;min-height:100vh">'
      + '<div style="background:#fff;border-radius:16px;padding:28px;max-width:440px;box-shadow:0 8px 24px #0002;text-align:center">'
      + '<h2 style="margin:0 0 8px">Dịch vụ Tiết kiệm</h2><p style="color:#555;margin:0 0 18px">Ứng dụng chạy trên GitHub. Link này là máy chủ dữ liệu (phiên bản ' + APP_VERSION + ').</p>'
      + '<a href="' + safe + '" target="_top" style="display:inline-block;background:#9a5200;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">Mở ứng dụng</a>'
      + '<p style="color:#888;font-size:13px;margin:16px 0 0">' + safe + '</p></div>'
      + '<script>try{window.top.location.href=' + JSON.stringify(url + v) + '}catch(e){}</script></body></html>';
    return HtmlService.createHtmlOutput(html).setTitle('Dịch vụ Tiết kiệm').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
}

// ===== API JSON cho bản chạy trên GitHub Pages =====
// Trang https://<tài khoản>.github.io/bank gửi POST {fn, args} tới link /exec này; mọi hàm vẫn tự kiểm tra token và quyền như khi chạy trong Apps Script.
const API_FNS = ['syncData', 'warm', 'login', 'logout', 'changePassword', 'ping', 'bootstrap', 'listTable', 'saveTable', 'deleteTable', 'listTKBD', 'saveTKBD', 'deleteTKBD',
  'listKM', 'saveKM', 'markPrinted', 'deleteKM', 'reportGifts', 'dashboard', 'listLoans', 'getLoan', 'saveLoan', 'deleteLoan', 'getImage', 'docSo',
  'getRates', 'saveRates', 'saveRateLogos', 'readRatesImage', 'saveReceiptTemplate', 'publicInfo', 'saveAppInfo', 'uploadBg'];
const API_MAP_ = () => ({ saveRateLogos, syncData, warm, login, logout, changePassword, ping, bootstrap, listTable, saveTable, deleteTable, listTKBD, saveTKBD, deleteTKBD,
  listKM, saveKM, markPrinted, deleteKM, reportGifts, dashboard, listLoans, getLoan, saveLoan, deleteLoan, getImage, docSo,
  getRates, saveRates, readRatesImage, saveReceiptTemplate, publicInfo, saveAppInfo, uploadBg });
let API_MODE_ = false;
function doPost(e) {
  let out; API_MODE_ = true; const t0 = Date.now();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(body.fn || ''), args = Array.isArray(body.args) ? body.args : [];
    const before = body.sync ? gen_() : ''; PATCHES_ = [];
    if (API_FNS.indexOf(fn) < 0) throw new Error('Hàm không hợp lệ: ' + fn);
    out = { ok: true, data: API_MAP_()[fn].apply(null, args) };
    if (fn === 'bootstrap' && out.data) out.data.appUrl = '';   // bản GitHub Pages tự dùng địa chỉ của chính nó
    // thao tác ghi: gửi kèm luôn dữ liệu mới để trình duyệt cập nhật bản sao tại chỗ mà không phải gọi thêm
    // chỉ gửi về các dòng vừa đổi nếu trình duyệt đang giữ đúng bản trước khi ghi; nếu không thì gửi lại toàn bộ
    if (body.sync && args[0]) { try { const pt = PATCHES_.filter(x => x.t === 'DATAS_TKBD' || x.t === 'TKBD_DATA_KM');
      const P = auth_(args[0]); out.sync = body.have && body.have === ugen_(P, before) ? { gen: ugen_(P, gen_()), patch: pt } : syncData(args[0], ''); } catch (e2) {} }
  } catch (err) {
    out = { ok: false, error: (err && err.message) || String(err) };
  }
  out.ms = Date.now() - t0;   // thời gian máy chủ xử lý, để giao diện đo tốc độ
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ===== TIỆN ÍCH =====
let SS_, TZ_;
function ss_() {
  if (SS_) return SS_;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  SS_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!SS_) throw new Error('Chưa cấu hình SPREADSHEET_ID trong Thuộc tính tập lệnh');
  return SS_;
}
function tz_() { return TZ_ || (TZ_ = ss_().getSpreadsheetTimeZone()); }
function sheet_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Không tìm thấy sheet ' + name);
  return sh;
}
let FAST_TZ_;
const p2_ = n => (n < 10 ? '0' : '') + n;
function fmtCell_(v) {
  if (v instanceof Date) {
    // Cùng múi giờ với script thì tự ghép chuỗi (nhanh hơn Utilities.formatDate rất nhiều khi bảng có hàng nghìn ô ngày)
    if (FAST_TZ_ === undefined) { try { FAST_TZ_ = typeof Session !== 'undefined' && Session.getScriptTimeZone() === tz_(); } catch (e) { FAST_TZ_ = false; } }
    if (FAST_TZ_) {
      if (isNaN(v)) return '';
      const d = v.getFullYear() + '-' + p2_(v.getMonth() + 1) + '-' + p2_(v.getDate());
      return v.getHours() || v.getMinutes() || v.getSeconds() ? d + ' ' + p2_(v.getHours()) + ':' + p2_(v.getMinutes()) + ':' + p2_(v.getSeconds()) : d;
    }
    const hasTime = v.getHours() || v.getMinutes() || v.getSeconds();
    return Utilities.formatDate(v, tz_(), hasTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  return v;
}

// ===== BỘ NHỚ ĐỆM DỮ LIỆU SHEET =====
// Mỗi sheet đọc một lần rồi lưu đệm (CacheService). Mọi thao tác ghi qua app tăng "thế hệ" để bỏ đệm cũ ngay.
// Sửa trực tiếp trên Google Sheet sẽ hiện trong app sau tối đa CACHE_TTL_ giây.
const CACHE_REF_ = ['Home', 'DSNV', 'TKBD_QUA_TANG', 'CHUONG_TRINH', 'Thang_gui', 'CAU_HINH', 'DM_VAYCAMCO', 'DM_VAYHUUTRI'];
// Bảng số liệu giữ đệm 6 giờ: ghi qua app được cập nhật ngay; sửa tay trên Google Sheet được trình kích hoạt 5 phút (caiTangToc) phát hiện
const CACHE_TTL_ = name => name === 'DATAS_TKBD' || name === 'TKBD_DATA_KM' ? 21600 : CACHE_REF_.indexOf(name) >= 0 ? 900 : 360;
// Mỗi bảng có "thế hệ" riêng: ghi vào bảng nào chỉ làm mới đệm của bảng đó (trước đây ghi một dòng là bỏ đệm mọi bảng).
let GENS_, VALS_ = {}, PATCHES_ = [];
function gens_() { return GENS_ || (GENS_ = PropertiesService.getScriptProperties().getProperties()); }
function tgen_(name) { const g = gens_(); return (g.CACHE_GEN || '1') + '-' + (g['G_' + name] || '0'); }
function gen_() { return sgen_('DATAS_TKBD') + '.' + sgen_('TKBD_DATA_KM'); }   // thế hệ dữ liệu gửi về trình duyệt
const newGen_ = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function touch_(name) {
  const v = newGen_(), ps = PropertiesService.getScriptProperties();
  if (name) { ps.setProperty('G_' + name, v); gens_()['G_' + name] = v; delete VALS_[name]; }
  else { ps.setProperty('CACHE_GEN', v); GENS_ = null; VALS_ = {}; }
}
/** Sau khi ghi: lưu bản đã sửa của bảng vào đệm với thế hệ mới (không phải đọc lại cả sheet lần sau). */
// Sau mỗi lần ghi chỉ lưu thêm "nhật ký thay đổi" nhỏ vào đệm (thay vì ghi lại cả bảng hàng MB). Đọc = bản gốc + nhật ký.
function commitVals_(name, vals, op) {
  VALS_[name] = vals;
  const lock = LockService.getScriptLock(); let locked = false; try { locked = lock.tryLock(5000); } catch (e) {}
  try {
    const c = CacheService.getScriptCache(), dk = 'dl_' + name + '_' + tgen_(name);
    let list = []; try { list = JSON.parse(c.get(dk) || '[]'); } catch (e) {}
    list.push(op); const js = JSON.stringify(list);
    if (list.length > 300 || js.length > 90000) storeVals_(name, vals);   // nhật ký dài: gộp vào bản gốc mới
    else { c.put(dk, js, CACHE_TTL_(name)); bumpSync_(name); }
  } finally { if (locked) lock.releaseLock(); }
}
function bumpSync_(name) { const v = newGen_(); PropertiesService.getScriptProperties().setProperty('S_' + name, v); gens_()['S_' + name] = v; }
function sgen_(name) { return tgen_(name) + '~' + (gens_()['S_' + name] || '0'); }
function applyLog_(name, v) {
  let list = []; try { list = JSON.parse(CacheService.getScriptCache().get('dl_' + name + '_' + tgen_(name)) || '[]'); } catch (e) {}
  list.forEach(op => {
    const k = v[0].map(h => String(h).trim()).indexOf(op.k); if (k < 0) return;
    const ids = [op.old, op.id].filter(x => x !== undefined && x !== ''), hit = i => v[i] && ids.some(x => sameKey_(v[i][k], x));
    const find = () => { if (op.i > 0 && hit(op.i)) return op.i; for (let i = 1; i < v.length; i++) if (hit(i)) return i; return -1; };
    const i = find();
    if (op.o === 'd') { if (i > 0) v.splice(i, 1); return; }
    if (i > 0) v[i] = op.r; else if (op.i > 0 && op.i < v.length && v[op.i].every(c => c === '' || c === null)) v[op.i] = op.r; else v.push(op.r);
  });
  return v;
}
/** Lưu đệm chuỗi lớn: cắt thành nhiều mảnh 30.000 ký tự (mỗi mục CacheService tối đa 100KB). */
function bigGet_(key) {
  try {
    const cache = CacheService.getScriptCache(), n = cache.get(key);
    if (!n) return null;
    const ks = []; for (let i = 0; i < +n; i++) ks.push(key + '_' + i);
    const parts = cache.getAll(ks);
    return ks.every(k => parts[k] != null) ? ks.map(k => parts[k]).join('') : null;
  } catch (e) { return null; }
}
function bigPut_(key, json, ttl) {
  try {
    if (json.length > 8000000) return;
    const CH = 30000, put = {}; let n = 0;
    for (let i = 0; i < json.length; i += CH) put[key + '_' + (n++)] = json.slice(i, i + CH);
    const cache = CacheService.getScriptCache(), ks = Object.keys(put);
    for (let i = 0; i < ks.length; i += 200) { const o = {}; ks.slice(i, i + 200).forEach(k => o[k] = put[k]); cache.putAll(o, ttl); }
    cache.put(key, String(n), ttl);
  } catch (e) {}
}
/** Ma trận giá trị (ô ngày đã đổi sang chuỗi) của một sheet, có lưu đệm. */
function values_(name) {
  if (VALS_[name]) return VALS_[name];
  const key = 'v' + tgen_(name) + '_' + name, hit = bigGet_(key);
  if (hit) { try { return (VALS_[name] = applyLog_(name, JSON.parse(hit))); } catch (e) {} }
  return readVals_(name);
}
/** Đọc thẳng từ sheet, làm bản gốc mới cho đệm (bỏ nhật ký cũ). */
function readVals_(name, noStore) {
  const sh = sheet_(name);
  const raw = sh.getDataRange().getValues();
  // bỏ cột trống ở cuối dòng tiêu đề và dòng trống hoàn toàn ở cuối bảng
  let w = raw[0].length; while (w > 0 && String(raw[0][w - 1]).trim() === '') w--;
  let h = raw.length; while (h > 1 && raw[h - 1].slice(0, w).every(c => c === '' || c === null)) h--;
  const vals = [];
  for (let i = 0; i < h; i++) { const r = raw[i], o = new Array(w); for (let j = 0; j < w; j++) o[j] = fmtCell_(r[j]); vals.push(o); }
  return noStore ? vals : storeVals_(name, vals);
}
function storeVals_(name, vals) {
  touch_(name); VALS_[name] = vals;
  bigPut_('v' + tgen_(name) + '_' + name, JSON.stringify(vals), CACHE_TTL_(name));
  return vals;
}
function toDate_(s) {
  if (!s) return '';
  if (s instanceof Date) return s;
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const d = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (d) return new Date(+d[3], +d[2] - 1, +d[1]);
  return s;
}
function ymd_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  const s = String(v || '');
  const d = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (d) return d[3] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[1]).slice(-2);
  return s.slice(0, 10);
}
// mã luôn bắt đầu bằng chữ cái: tránh Google Sheet tự đổi mã kiểu "01234567" hay "12e45678" thành số (làm không tìm lại được bản ghi)
/** Mã do trình duyệt tạo sẵn (để hiện và in ngay trước khi máy chủ ghi xong): dùng nếu đúng dạng và chưa trùng. */
function clientId_(name, id) { return /^[a-f][0-9a-f]{7}$/.test(String(id || '')) && !findRow_(name, id) ? String(id) : newId_(); }
function newId_() { const h = Utilities.getUuid().replace(/-/g, ''); return 'abcdef'.charAt(parseInt(h.charAt(8), 16) % 6) + h.slice(1, 8); }
const sameKey_ = (a, b) => { const x = String(a === null || a === undefined ? '' : a).trim(), y = String(b === null || b === undefined ? '' : b).trim();
  return x === y || (x !== '' && y !== '' && !isNaN(x) && !isNaN(y) && Number(x) === Number(y)); };
function num_(v) {
  if (typeof v === 'number') return v;
  return Number(String(v || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
}

/** Đọc toàn bộ sheet thành mảng object (bỏ dòng trống theo cột khoá). */
function readTable_(name, keyCol, skip) {
  const values = values_(name);
  const headers = values[0].map(h => String(h).trim());
  const rows = [], sk = skip || [];
  const cols = headers.map((h, j) => [h, j]).filter(([h]) => h && sk.indexOf(h) < 0);
  for (let i = 1; i < values.length; i++) {
    const o = { _row: i + 1 }, r = values[i];
    for (let c = 0; c < cols.length; c++) o[cols[c][0]] = r[cols[c][1]];
    if (keyCol && (o[keyCol] === '' || o[keyCol] === undefined)) continue;
    rows.push(o);
  }
  return { headers: headers.filter(h => h && !(skip || []).includes(h)), rows };
}

/** Tìm số dòng trên sheet của bản ghi theo khoá, dùng bản đệm rồi kiểm tra lại đúng ô trên sheet (phòng khi sheet vừa bị sửa tay). */
function locate_(sh, name, keyCol, key, mustExist) {
  for (let pass = 0; pass < 2; pass++) {
    const vals = pass ? readVals_(name) : values_(name), kIdx = vals[0].map(h => String(h).trim()).indexOf(keyCol);
    if (kIdx < 0) return { vals, kIdx, rowNum: -1 };
    let rowNum = -1;
    if (key !== undefined && key !== '') for (let i = 1; i < vals.length; i++) if (sameKey_(vals[i][kIdx], key)) { rowNum = i + 1; break; }
    if (rowNum < 0) { if (pass || !mustExist) return { vals, kIdx, rowNum }; continue; }   // bản ghi phải có mà không thấy trong đệm: đọc lại sheet cho chắc
    const raw = sh.getRange(rowNum, 1, 1, vals[0].length).getValues()[0];
    if (sameKey_(fmtCell_(raw[kIdx]), key)) return { vals, kIdx, rowNum, raw };
  }
  return { vals: values_(name), kIdx: -1, rowNum: -1 };
}
function writeRow_(name, keyCol, rec, originalKey) {
  const sh = sheet_(name);
  const lookup = originalKey !== undefined && originalKey !== '' ? originalKey : rec[keyCol];
  const must = originalKey !== undefined && originalKey !== '', loc = locate_(sh, name, keyCol, lookup, must), vals = loc.vals.slice();
  if (must && loc.rowNum < 0) throw new Error('Không tìm thấy bản ghi cần sửa (' + lookup + '), có thể đã bị xoá hoặc sửa trực tiếp trên Google Sheet. Hãy tải lại trang rồi thử lại.');
  const headers = vals[0].map(h => String(h).trim());
  const dateCols = /ngày|ngaysinh|thời gian/i;
  const build = (old) => headers.map((h, j) => {
    if (!(h in rec)) return old ? old[j] : '';
    const v = rec[h];
    if (h !== 'Ngày cập nhật' && dateCols.test(h) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) {
      return v.length > 10 ? new Date(v.replace(' ', 'T')) : toDate_(v);
    }
    return v;
  });
  let row, idx;
  if (loc.rowNum > 0) {
    row = build(loc.raw); sh.getRange(loc.rowNum, 1, 1, headers.length).setValues([row]); idx = loc.rowNum - 1;
  } else {
    // ghi vào dòng trống đầu tiên của cột khoá (sheet danh mục có nhiều dòng trống), nếu không thì nối cuối
    let target = -1;
    if (loc.kIdx >= 0 && vals.length < 200) {
      for (let i = 1; i < vals.length; i++) if (vals[i].every(c => c === '' || c === null)) { target = i + 1; break; }
    }
    row = build(null);
    if (target > 0) { sh.getRange(target, 1, 1, headers.length).setValues([row]); idx = target - 1; }
    else { sh.appendRow(row); idx = vals.length; }
  }
  const f = row.map(fmtCell_); vals[idx] = f;
  commitVals_(name, vals, { o: 'p', k: keyCol, id: rec[keyCol] !== undefined && rec[keyCol] !== '' ? rec[keyCol] : lookup, old: lookup, i: idx, r: f });
  const o = {}; headers.forEach((h, j) => { if (h) o[h] = f[j]; });
  PATCHES_.push({ t: name, op: 'put', key: keyCol, old: lookup, row: o });
  return true;
}
function deleteRowByKey_(name, keyCol, key) {
  const sh = sheet_(name), loc = locate_(sh, name, keyCol, key, true);
  if (loc.rowNum < 0) throw new Error('Không tìm thấy bản ghi ' + key);
  sh.deleteRow(loc.rowNum);
  const vals = loc.vals.slice(); vals.splice(loc.rowNum - 1, 1);
  commitVals_(name, vals, { o: 'd', k: keyCol, id: key, i: loc.rowNum - 1 });
  PATCHES_.push({ t: name, op: 'del', key: keyCol, old: key });
  return true;
}

// ===== ĐĂNG NHẬP & PHÂN QUYỀN =====
/*
 * Hai vai trò (cột QuyenAppsheet trong DSNV):
 *  - Admin: toàn quyền mọi mục; quản lý nhân viên, mật khẩu, phân quyền; sửa/xoá mọi bản ghi.
 *  - User (Nhân viên): chỉ dùng các mục được tick trong 4 cột Quyenxem/Quyenthem/Quyensua/Quyenxoa;
 *    chỉ sửa/xoá được bản ghi do chính mình nhập; không vào được Danh sách nhân viên;
 *    tự đổi được mật khẩu của mình.
 *  - Kiểm soát (ghi "Kiểm soát"; giá trị cũ "kiemsoat" vẫn nhận): quyền chức năng theo 4 cột như Nhân viên, nhưng XEM được số liệu của tất cả nhân viên;
 *    sửa/xoá được bản ghi của mọi nhân viên (KIEMSOAT_SUA_TAT_CA = false thì chỉ bản của mình); không vào Danh sách nhân viên.
 */
const KIEMSOAT_SUA_TAT_CA = true;   // Kiểm soát sửa/xoá được bản ghi của mọi nhân viên
const ADMIN_ONLY = ['DANH SÁCH NHÂN VIÊN'];
function splitPerm_(s) { return String(s || '').split(',').map(x => x.trim()).filter(Boolean); }
function expandPerm_(list) {
  // dữ liệu cũ dùng tên ngắn như "QUÀ TẶNG" -> khớp mọi module bắt đầu bằng tên đó
  const out = new Set();
  list.forEach(p => ALL_MODULES.forEach(m => { if (m === p || m.indexOf(p) === 0) out.add(m); }));
  return Array.from(out).filter(m => ADMIN_ONLY.indexOf(m) < 0);
}
/** Vai trò Kiểm soát: lưu "Kiểm soát" (vẫn nhận giá trị cũ "kiemsoat") */
function isKS_(v) { const t = String(v || '').normalize('NFC').trim().toLowerCase(); return t === 'kiểm soát' || t === 'kiemsoat' || t === 'kiem soat'; }
/** Thông tin đơn vị của từng nhân viên (các cột thêm vào sheet DSNV): hiện trên app, phiếu in và báo cáo của tài khoản đó */
const DV_COLS = ['Tentinh', 'Tendonvi', 'Diachi', 'STK', 'Nganhang', 'Giamdoc', 'KeToan'];
function ensureDvCols_() {   // tự thêm các cột còn thiếu vào cuối dòng tiêu đề sheet DSNV
  const sh = sheet_('DSNV'), last = sh.getLastColumn(), head = sh.getRange(1, 1, 1, last).getValues()[0].map(h => String(h).trim());
  const hn = head.map(keyNorm_), miss = DV_COLS.filter(c => !DV_ALIAS_[c].some(a => hn.indexOf(a) >= 0)); if (!miss.length) return false;
  sh.getRange(1, last + 1, 1, miss.length).setValues([miss]); SpreadsheetApp.flush(); touch_('DSNV'); return true;
}
// Khớp tên cột linh hoạt: "Tendonvi", "Tên đơn vị", "TenDonVi", "Ten don vi" đều được
const keyNorm_ = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const DV_ALIAS_ = { Tentinh: ['tentinh', 'tinh', 'donvicaptren'], Tendonvi: ['tendonvi', 'donvi'], Diachi: ['diachi', 'diachidonvi'], STK: ['stk', 'sotaikhoan'], Nganhang: ['nganhang'], Giamdoc: ['giamdoc'], KeToan: ['ketoan'] };
function dvOf_(nv) {
  const o = {}, keys = Object.keys(nv);
  DV_COLS.forEach(c => { const al = DV_ALIAS_[c]; for (const k of keys) { if (al.indexOf(keyNorm_(k)) < 0) continue;
    const v = String(nv[k] === undefined || nv[k] === null ? '' : nv[k]).trim(); if (v) { o[c] = v; break; } } });
  return o;
}
/** DSNV nhỏ: đọc lại từ sheet khi mở app/đăng nhập để sửa tay trên Google Sheet (tên đơn vị, quyền…) có hiệu lực ngay */
function refreshDSNV_() {
  try { const fresh = readVals_('DSNV', true); if (JSON.stringify(fresh) === JSON.stringify(values_('DSNV'))) return false;
    storeVals_('DSNV', fresh); return true; } catch (e) { return false; }
}
function profile_(nv) {
  const isAdmin = String(nv.QuyenAppsheet) === 'Admin', ks = isKS_(nv.QuyenAppsheet);
  return {
    MNV: nv.MNV, Hoten: String(nv.Hoten).trim(), Chucvu: nv.Chucvu, Phong: nv.Phong, Gioitinh: gtOf_(nv), admin: isAdmin,
    viewAll: isAdmin || ks, editAll: isAdmin || (ks && KIEMSOAT_SUA_TAT_CA),
    role: isAdmin ? 'Admin' : ks ? 'Kiểm soát' : 'Nhân viên',
    dv: dvOf_(nv),
    xem: isAdmin ? ALL_MODULES : withDash_(ks, expandPerm_(splitPerm_(nv.Quyenxem))),
    them: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyenthem)),
    sua: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyensua)),
    xoa: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyenxoa)),
  };
}
// Mọi tài khoản đều có Trang chủ số liệu như Admin; số liệu vẫn lọc theo quyền (Nhân viên chỉ thấy số của mình)
function withDash_(ks, a) { return a.indexOf('DASHBOARD') < 0 ? a.concat(['DASHBOARD']) : a; }
// Cột giới tính: "Gioitinh", "Giới tính", "GioiTinh"… đều được
function gtOf_(nv) { for (const k of Object.keys(nv)) if (keyNorm_(k) === 'gioitinh') { const v = String(nv[k] == null ? '' : nv[k]).trim(); if (v) return v; } return ''; }
function active_(nv) { return !nv.Trangthai || String(nv.Trangthai).indexOf('Đang làm') >= 0; }

// Token tự ký (HMAC) để phiên đăng nhập dùng được ở nhiều tab và kéo dài tới 30 ngày.
function secret_() {
  const pr = PropertiesService.getScriptProperties();
  let k = pr.getProperty('TOKEN_SECRET');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('TOKEN_SECRET', k); }
  return k;
}
function sign_(payload) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret_()));
}
function makeToken_(mnv, ms) {
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({ u: mnv, e: Date.now() + ms }));
  return payload + '.' + sign_(payload);
}

function login(user, pass, remember) {
  refreshDSNV_();
  const { rows } = readTable_('DSNV', 'MNV');
  const u = String(user || '').trim().toLowerCase(), pw = String(pass || '').trim();
  if (!u || !pw) throw new Error('Nhập mã nhân viên (hoặc email) và mật khẩu');
  // Chuẩn hoá: bỏ khoảng trắng; mật khẩu dạng số trong Sheet có thể mất số 0 ở đầu
  const samePw = mk => { const a = String(mk === null || mk === undefined ? '' : mk).trim();
    return a === pw || (/^\d+$/.test(pw) && /^\d+(\.0+)?$/.test(a) && Number(a) === Number(pw)); };
  const cands = rows.filter(r => String(r.MNV).trim().toLowerCase() === u || (r.Email && String(r.Email).trim().toLowerCase() === u));
  if (!cands.length) throw new Error('Không tìm thấy mã nhân viên/email "' + String(user).trim() + '" trong sheet DSNV');
  const ok = cands.filter(r => samePw(r.MK));
  if (!ok.length) throw new Error('Sai mật khẩu');
  const nv = ok.find(r => /Đang làm/.test(String(r.Trangthai))) || ok.find(active_) || ok[0];
  if (!active_(nv)) throw new Error('Tài khoản đã ngừng hoạt động (cột Trangthai)');
  const ms = remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 3600e3;
  const token = makeToken_(nv.MNV, ms);
  // trả luôn dữ liệu khởi động để giao diện không phải gọi thêm một lần nữa
  let boot = null; try { boot = bootstrap(token, true); } catch (e) {}   // không kèm số liệu Trang chủ để đăng nhập nhanh
  return { token, user: profile_(nv), boot };
}

function auth_(token, module, action) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || sign_(parts[0]) !== parts[1]) throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  const data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (Date.now() > data.e) throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  // nạp lại quyền từ DSNV (lưu đệm 2 phút) để thay đổi phân quyền có hiệu lực ngay
  const cache = CacheService.getScriptCache();
  let p = cache.get('p_' + data.u);
  if (p) p = JSON.parse(p);
  else {
    const nv = readTable_('DSNV', 'MNV').rows.find(r => String(r.MNV) === String(data.u));
    if (!nv || !active_(nv)) throw new Error('Tài khoản không còn hoạt động');
    p = profile_(nv);
    cache.put('p_' + data.u, JSON.stringify(p), 120);
  }
  if (module && !(p[action || 'xem'] || []).includes(module)) throw new Error('Bạn không có quyền ' + ({ xem: 'xem', them: 'thêm', sua: 'sửa', xoa: 'xoá' }[action || 'xem']) + ' mục ' + module);
  return p;
}
function logout() { return true; }

/** Nhân viên chỉ sửa/xoá bản ghi do mình nhập. Admin thì được tất cả. */
function own_(p, row, field) {
  if (p.admin || p.editAll || !row) return;
  const v = String(row[field] || '');
  if (v.indexOf(p.MNV) !== 0 && v !== p.Hoten) throw new Error('Nhân viên chỉ được sửa/xoá bản ghi do chính mình nhập');
}
/** Phân quyền xem: Admin xem tất cả; tài khoản khác chỉ xem bản ghi do chính mình nhập. */
function isMine_(p, v) { if (p.admin || p.viewAll) return true; v = String(v || ''); return (!!p.MNV && v.indexOf(p.MNV) === 0) || (!!p.Hoten && v === p.Hoten); }
const OWNER_COL_ = { DATAS_TKBD: 'Tên đăng nhập', TKBD_DATA_KM: 'Tên đăng nhập' };
function ugen_(p, g) { return p.admin || p.viewAll ? g : g + '|' + p.MNV; }   // thế hệ dữ liệu riêng từng nhân viên (dữ liệu đã lọc khác nhau)
function findRow_(name, id) { return readTable_(name, 'ID').rows.find(r => sameKey_(r.ID, id)); }

function changePassword(token, oldPass, newPass) {
  const p = auth_(token);
  if (!newPass || String(newPass).length < 4) throw new Error('Mật khẩu mới cần ít nhất 4 ký tự');
  const nv = readTable_('DSNV', 'MNV').rows.find(r => String(r.MNV) === String(p.MNV));
  if (String(nv.MK) !== String(oldPass)) throw new Error('Mật khẩu hiện tại không đúng');
  writeRow_('DSNV', 'MNV', { MNV: p.MNV, MK: String(newPass) }, p.MNV);
  return true;
}

// ===== GIỮ ẤM DỮ LIỆU =====
/** Giao diện gọi khi đang ở màn đăng nhập: đánh thức máy chủ và nạp sẵn các sheet cần cho đăng nhập. */
function warm() {
  const t = Date.now();
  ['DSNV', 'Home', 'TKBD_QUA_TANG', 'CHUONG_TRINH', 'Thang_gui'].forEach(n => { try { values_(n); } catch (e) {} });
  try { getConfig_('THONG_TIN_APP'); } catch (e) {}
  return { version: APP_VERSION, ms: Date.now() - t };
}
/** Chạy định kỳ (trình kích hoạt 5 phút): đọc sẵn các sheet vào bộ nhớ đệm để người dùng mở app không phải chờ. */
function giuAmDuLieu() {
  ['Home', 'DSNV', 'TKBD_QUA_TANG', 'CHUONG_TRINH', 'Thang_gui', 'CAU_HINH', 'DATAS_TKBD', 'TKBD_DATA_KM'].forEach(n => {
    // so bản đệm với sheet: chỉ làm mới khi có sửa trực tiếp trên Google Sheet (để trình duyệt không phải tải lại vô ích)
    try { VALS_ = {}; const cur = JSON.stringify(values_(n)), fresh = readVals_(n, true); if (JSON.stringify(fresh) !== cur) storeVals_(n, fresh); } catch (e) {}
  });
  ['DATAS_TKBD', 'TKBD_DATA_KM'].forEach(n => { try { pack_(n); } catch (e) {} });   // gói sẵn dữ liệu gửi về trình duyệt
}
/** Chạy hàm này MỘT LẦN trong trình soạn Apps Script để bật chế độ tải nhanh (tạo trình kích hoạt 5 phút). */
function caiTangToc() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'giuAmDuLieu').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('giuAmDuLieu').timeBased().everyMinutes(5).create();
  try { ensureDvCols_(); } catch (e) {}   // thêm sẵn các cột thông tin đơn vị vào DSNV
  giuAmDuLieu();
  return 'Đã bật tải nhanh: dữ liệu được đọc sẵn mỗi 5 phút';
}

// ===== KIỂM TRA NHANH =====
function ping() { return { ok: true, version: APP_VERSION, time: new Date().toISOString() }; }

/**
 * Chạy hàm này trong trình soạn Apps Script (chọn kiemTra > Chạy) khi app đứng ở "Đang tải…".
 * Kết quả xem ở Nhật ký thực thi: tên file Sheet, các sheet đọc được, số dòng, lỗi nếu có.
 */
function kiemTra() {
  const out = ['Phiên bản Code.gs: ' + APP_VERSION];
  let ss;
  try { ss = ss_(); out.push('Google Sheet: ' + ss.getName() + ' (' + ss.getSheets().length + ' sheet)'); }
  catch (e) { out.push('KHÔNG mở được Google Sheet: ' + e.message + ' → đặt Script Property SPREADSHEET_ID'); Logger.log(out.join('\n')); return out.join('\n'); }
  const need = { Home: 'Module', DSNV: 'MNV', TKBD_QUA_TANG: 'Tên quà tặng', CHUONG_TRINH: 'Tên chương trình', Thang_gui: 'Kỳ hạn' };
  Object.keys(need).forEach(function (n) {
    try { out.push('  ' + n + ': ' + readTable_(n, need[n]).rows.length + ' dòng'); }
    catch (e) { out.push('  ' + n + ': LỖI ' + e.message); }
  });
  try { out.push('URL web app: ' + (ScriptApp.getService().getUrl() || '(chưa triển khai)')); } catch (e) { out.push('URL web app: LỖI ' + e.message); }
  try {
    const nv = readTable_('DSNV', 'MNV').rows.find(function (r) { return active_(r); });
    if (nv) {
      const t = makeToken_(nv.MNV, 60000);
      const b = bootstrap(t);
      const json = JSON.stringify(b);
      out.push('Khởi động thử với ' + nv.MNV + ': OK, ' + Math.round(json.length / 1024) + ' KB');
      if (/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/.test(json)) out.push('  CẢNH BÁO: dữ liệu khởi động có kiểu Ngày chưa đổi sang chữ');
    }
  } catch (e) { out.push('Khởi động thử: LỖI ' + e.message); }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

// ===== DỮ LIỆU DÙNG CHUNG =====
function bootstrap(token, noDash) {
  if (refreshDSNV_()) { try { const u = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(String(token).split('.')[0])).getDataAsString()).u; CacheService.getScriptCache().remove('p_' + u); } catch (e) {} }
  const me = auth_(token);
  const home = readTable_('Home', 'Module').rows.map(r => ({ group: r.Group, module: r.Module, desc: r.Mota }));
  // JSON hoá để chắc chắn không còn kiểu Date (google.script.run sẽ trả về null nếu có Date)
  return safe_({
    home,
    gifts: readTable_('TKBD_QUA_TANG', 'Tên quà tặng').rows.map(r => r['Tên quà tặng']),
    programs: readTable_('CHUONG_TRINH', 'Tên chương trình').rows.map(r => ({ name: r['Tên chương trình'], active: r.Set === 'Có hiệu lực' })),
    terms: readTable_('Thang_gui', 'Kỳ hạn').rows.map(r => r['Kỳ hạn']),
    staff: readTable_('DSNV', 'MNV').rows.map(r => ({ MNV: r.MNV, Hoten: String(r.Hoten).trim(), Phong: r.Phong })),
    modules: ALL_MODULES,
    phieu: getConfig_('MAU_PHIEU_QUA'),
    info: publicInfo(),
    me,
    appUrl: API_MODE_ ? '' : ScriptApp.getService().getUrl(),   // bản GitHub Pages không cần (và gọi hàm này tốn thời gian)
    // số liệu Trang chủ đi kèm luôn (nếu có quyền) để không phải gọi dashboard riêng
    dash: !noDash && (me.xem || []).indexOf('DASHBOARD') >= 0 ? dashboard(token) : null,
  });
}
function safe_(o) { return JSON.parse(JSON.stringify(o)); }

// ===== BẢNG DANH MỤC (CRUD chung) =====
function listTable(token, name) {
  const cfg = TABLES[name]; if (!cfg) throw new Error('Bảng không hợp lệ');
  auth_(token, cfg.module, 'xem');
  const t = readTable_(name, cfg.key, cfg.skip);
  if (name === 'DSNV') t.rows.forEach(r => { const d = dvOf_(r); DV_COLS.forEach(c => { if (!(c in r)) r[c] = d[c] || ''; }); });   // tên cột chuẩn cho form sửa
  return t;
}
function saveTable(token, name, rec, originalKey) {
  const cfg = TABLES[name]; if (!cfg) throw new Error('Bảng không hợp lệ');
  auth_(token, cfg.module, originalKey ? 'sua' : 'them');
  if (!rec[cfg.key]) throw new Error('Thiếu ' + cfg.key);
  if (name === 'DSNV') { if (!rec.MK) delete rec.MK; CacheService.getScriptCache().remove('p_' + (originalKey || rec.MNV)); if (DV_COLS.some(c => rec[c] !== undefined)) { ensureDvCols_();
      // sheet có thể đặt tên cột khác (vd "Tên đơn vị"): ghi vào đúng cột đang có
      const hd = values_('DSNV')[0].map(h => String(h).trim());
      DV_COLS.forEach(c => { if (!(c in rec) || hd.indexOf(c) >= 0) return; const h = hd.find(x => DV_ALIAS_[c].indexOf(keyNorm_(x)) >= 0); if (h) { rec[h] = rec[c]; delete rec[c]; } }); } }
  return writeRow_(name, cfg.key, rec, originalKey);
}
function deleteTable(token, name, key) {
  const cfg = TABLES[name]; if (!cfg) throw new Error('Bảng không hợp lệ');
  const p = auth_(token, cfg.module, 'xoa');
  if (name === 'DSNV' && String(key) === String(p.MNV)) throw new Error('Không thể tự xoá tài khoản của mình');
  return deleteRowByKey_(name, cfg.key, key);
}

// ===== PHÁT SINH TKBD (thu/chi) =====
function listTKBD(token, f) {
  const me = auth_(token, 'PHÁT SINH TKBD');
  f = f || {};
  let rows = readTable_('DATAS_TKBD', 'ID').rows;
  rows = rows.filter(r => {
    if (!isMine_(me, r['Tên đăng nhập'])) return false;
    const d = ymd_(r['Ngày nhập']);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (f.type && r['Dạng NX'] !== f.type) return false;
    if (f.q && JSON.stringify(r).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
    return true;
  });
  rows.sort((a, b) => String(b['Ngày nhập']).localeCompare(String(a['Ngày nhập'])) || String(b['Dấu thời gian']).localeCompare(String(a['Dấu thời gian'])));
  let thu = 0, chi = 0;
  rows.forEach(r => { if (r['Dạng NX'] === 'THU') thu += num_(r['Tổng tiền']); if (r['Dạng NX'] === 'CHI') chi += num_(r['Tổng tiền']); });
  return { total: rows.length, thu, chi, rows: page_(rows, f) };
}
function saveTKBD(token, rec) {
  const isNew = !rec.ID || rec._new, p = auth_(token, 'PHÁT SINH TKBD', isNew ? 'them' : 'sua');
  const out = {
    'Ngày nhập': rec['Ngày nhập'], 'Dạng NX': rec['Dạng NX'], 'Tổng tiền': num_(rec['Tổng tiền']),
    'Thành chữ': docSo(num_(rec['Tổng tiền'])),
  };
  if (isNew) {
    out.ID = clientId_('DATAS_TKBD', rec.ID);
    out['Dấu thời gian'] = new Date();
    out['Tên đăng nhập'] = p.MNV + ' - ' + p.Hoten;
  } else { own_(p, findRow_('DATAS_TKBD', rec.ID), 'Tên đăng nhập'); out.ID = rec.ID; }
  writeRow_('DATAS_TKBD', 'ID', out, isNew ? undefined : rec.ID);
  return out.ID;
}
function deleteTKBD(token, id) { own_(auth_(token, 'PHÁT SINH TKBD', 'xoa'), findRow_('DATAS_TKBD', id), 'Tên đăng nhập'); return deleteRowByKey_('DATAS_TKBD', 'ID', id); }

// ===== QUÀ TẶNG TKBD =====
function listKM(token, f) {
  const me = auth_(token, 'QUÀ TẶNG TKBD');
  f = f || {};
  const q = (f.q || '').toLowerCase();
  let rows = readTable_('TKBD_DATA_KM', 'ID').rows.filter(r => {
    if (!isMine_(me, r['Tên đăng nhập'])) return false;
    const d = ymd_(r['Ngày gửi']);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (f.gift && r['Loại quà tặng'] !== f.gift) return false;
    if (f.status && (r['Trạng thái'] || 'Chưa nhận') !== f.status) return false;
    if (f.program && r['Tên chương trình'] !== f.program) return false;
    if (q && (String(r['Tên Khách hàng']) + ' ' + r['Sổ sổ thẻ']).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  rows.sort((a, b) => String(b['Dấu thời gian']).localeCompare(String(a['Dấu thời gian'])));
  const sum = rows.reduce((s, r) => s + num_(r['Số tiền gửi']), 0);
  return { total: rows.length, sum, rows: page_(rows, f) };
}
function saveKM(token, rec) {
  const isNew = !rec.ID || rec._new, p = auth_(token, 'QUÀ TẶNG TKBD', isNew ? 'them' : 'sua');
  const amt = num_(rec['Số tiền gửi']);
  const d = toDate_(rec['Ngày gửi']);
  const out = {
    'Tên Khách hàng': String(rec['Tên Khách hàng'] || '').trim().toUpperCase(),
    'Sổ sổ thẻ': rec['Sổ sổ thẻ'], 'Số tiền gửi': amt, 'Kỳ hạn': rec['Kỳ hạn'], 'Ngày gửi': rec['Ngày gửi'],
    'Loại quà tặng': rec['Loại quà tặng'], 'Trạng thái': rec['Trạng thái'] || 'Đã nhận',
    'Thành chữ': docSo(amt), 'Tên chương trình': rec['Tên chương trình'],
  };
  out.Key = out['Tên Khách hàng'] + ' - Tiền gửi ' + amt + ' - Kỳ hạn ' + out['Kỳ hạn'] + ' - Ngày gửi ' +
    (d instanceof Date ? d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() : '');
  if (!out['Sổ sổ thẻ']) throw new Error('Thiếu số sổ/thẻ');
  if (isNew) {
    // chặn trùng sổ
    const dup = readTable_('TKBD_DATA_KM', 'ID').rows.find(r => String(r['Sổ sổ thẻ']) === String(out['Sổ sổ thẻ']) && ymd_(r['Ngày gửi']) === ymd_(rec['Ngày gửi']));
    if (dup) throw new Error('Sổ ' + out['Sổ sổ thẻ'] + ' đã nhận quà ngày này (' + dup['Tên Khách hàng'] + ')');
    out.ID = clientId_('TKBD_DATA_KM', rec.ID);
    out['Dấu thời gian'] = new Date();
    out['Tên đăng nhập'] = p.MNV + ' - ' + p.Hoten;
  } else {
    own_(p, findRow_('TKBD_DATA_KM', rec.ID), 'Tên đăng nhập');
    out.ID = rec.ID;
    out['Ngày cập nhật'] = new Date();
  }
  if (rec['File in']) out['File in'] = rec['File in'];
  writeRow_('TKBD_DATA_KM', 'ID', out, isNew ? undefined : rec.ID);
  return out.ID;
}
function markPrinted(token, id) {
  own_(auth_(token, 'QUÀ TẶNG TKBD', 'xem'), findRow_('TKBD_DATA_KM', id), 'Tên đăng nhập');
  return writeRow_('TKBD_DATA_KM', 'ID', { ID: id, 'File in': 'OK' }, id);
}
function deleteKM(token, id) { own_(auth_(token, 'QUÀ TẶNG TKBD', 'xoa'), findRow_('TKBD_DATA_KM', id), 'Tên đăng nhập'); return deleteRowByKey_('TKBD_DATA_KM', 'ID', id); }

// ===== BÁO CÁO QUÀ TẶNG =====
function reportGifts(token, from, to) {
  const me = auth_(token, 'BÁO CÁO QUÀ TẶNG');
  const rows = readTable_('TKBD_DATA_KM', 'ID').rows.filter(r => { const d = ymd_(r['Ngày gửi']); return d >= from && d <= to && isMine_(me, r['Tên đăng nhập']); });
  rows.sort((a, b) => ymd_(a['Ngày gửi']).localeCompare(ymd_(b['Ngày gửi'])) || String(a['Dấu thời gian']).localeCompare(String(b['Dấu thời gian'])));
  return rows.map(r => ({
    ten: r['Tên Khách hàng'], so: r['Sổ sổ thẻ'], tien: num_(r['Số tiền gửi']), kyhan: r['Kỳ hạn'],
    ngay: ymd_(r['Ngày gửi']), qua: r['Loại quà tặng'], tt: r['Trạng thái'] || '', ct: r['Tên chương trình'] || '',
  }));
}

// ===== ĐỒNG BỘ DỮ LIỆU VỀ TRÌNH DUYỆT =====
// Giống AppSheet: trình duyệt tải các bảng số liệu một lần, lưu lại, rồi lọc/tính báo cáo tại chỗ (tức thì).
// have = mã thế hệ dữ liệu trình duyệt đang giữ; trùng với máy chủ thì chỉ trả {same:true} cho nhẹ.
// Bảng được nén theo cột (cột lặp nhiều giá trị thì gửi danh mục + chỉ số), bỏ các cột tự tính lại được, để gói dữ liệu nhỏ.
const SYNC_DROP_ = ['Thành chữ', 'Key', 'Ngày cập nhật'];
function pack_(name, p) {
  const who = p && !p.admin && !p.viewAll ? '_' + p.MNV : '', key = 's' + sgen_(name) + '_' + name + who, hit = bigGet_(key);
  if (hit) return hit;
  let m = values_(name); const h = m[0].map(x => String(x).trim()), cols = [], hs = [], key2 = 's' + sgen_(name) + '_' + name + who;   // đọc sheet có thể đổi thế hệ
  if (who) { const oc = h.indexOf(OWNER_COL_[name]); m = [m[0]].concat(m.slice(1).filter(r => isMine_(p, oc >= 0 ? r[oc] : ''))); }   // nhân viên: chỉ dòng của mình
  h.forEach((hd, j) => {
    if (!hd || SYNC_DROP_.indexOf(hd) >= 0) return;
    const col = []; for (let i = 1; i < m.length; i++) col.push(m[i][j] === null ? '' : m[i][j]);
    const dict = {}, d = [], idx = [];
    col.forEach(v => { const k = typeof v + ':' + v; if (!(k in dict)) { dict[k] = d.length; d.push(v); } idx.push(dict[k]); });
    hs.push(hd); cols.push(d.length * 3 < col.length ? { d, i: idx } : col);
  });
  const json = JSON.stringify({ h: hs, n: m.length - 1, c: cols });
  bigPut_(key2, json, CACHE_TTL_(name));
  return json;
}
function syncData(token, have) {
  const p = auth_(token), x = p.xem || [], g = ugen_(p, gen_());
  if (have && have === g) return { gen: g, same: true };
  const t = {};
  if (x.indexOf('PHÁT SINH TKBD') >= 0 || x.indexOf('DASHBOARD') >= 0) t.DATAS_TKBD = JSON.parse(pack_('DATAS_TKBD', p));
  if (x.indexOf('QUÀ TẶNG TKBD') >= 0 || x.indexOf('BÁO CÁO QUÀ TẶNG') >= 0 || x.indexOf('DASHBOARD') >= 0) t.TKBD_DATA_KM = JSON.parse(pack_('TKBD_DATA_KM', p));
  return { gen: ugen_(p, gen_()), tables: t };
}

// ===== DASHBOARD =====
function dashboard(token) {
  const me = auth_(token, 'DASHBOARD');
  const tk = readTable_('DATAS_TKBD', 'ID').rows.filter(r => isMine_(me, r['Tên đăng nhập']));
  const km = readTable_('TKBD_DATA_KM', 'ID').rows.filter(r => isMine_(me, r['Tên đăng nhập']));
  return {
    tkbd: tk.map(r => [ymd_(r['Ngày nhập']), r['Dạng NX'], num_(r['Tổng tiền'])]),
    km: km.map(r => [ymd_(r['Ngày gửi']), r['Loại quà tặng'] || '', num_(r['Số tiền gửi']), r['Tên chương trình'] || '', String(r['Tên đăng nhập'] || '').split(' - ')[1] || '']),
  };
}

// ===== HỒ SƠ VAY (cầm cố / hưu trí): TH_ = hồ sơ, CT_ = từng ảnh giấy tờ =====
function listLoans(token, kind) {
  const L = LOANS[kind], me = auth_(token, L.module);
  const heads = readTable_(L.head, 'ID').rows.filter(r => isMine_(me, r['Tên nhân viên']));
  const det = readTable_(L.detail, 'ID').rows;
  const cnt = {}; det.forEach(d => { if (d['Hình ảnh']) cnt[d.IDT] = (cnt[d.IDT] || 0) + 1; });
  const dm = readTable_(L.dm, 'Loại hồ sơ', ['Ảnh mẫu']).rows.map(r => ({ ten: r['Loại hồ sơ'], nhom: r['Nhóm'] }));
  heads.forEach(h => { h._docs = cnt[h.ID] || 0; });
  heads.sort((a, b) => String(b['Thời gian']).localeCompare(String(a['Thời gian'])));
  return { rows: heads, dm };
}
function getLoan(token, kind, id) {
  const L = LOANS[kind], me = auth_(token, L.module);
  const head = readTable_(L.head, 'ID').rows.find(r => r.ID === id);
  if (head && !isMine_(me, head['Tên nhân viên'])) throw new Error('Bạn chỉ được xem hồ sơ do chính mình nhập');
  const docs = readTable_(L.detail, 'ID').rows.filter(r => r.IDT === id);
  return { head, docs };
}
/** docs: [{ten, nhom, dataUrl? , fileId?}] */
function saveLoan(token, kind, rec, docs) {
  const L = LOANS[kind];
  const p = auth_(token, L.module, rec.ID ? 'sua' : 'them');
  if (rec.ID) own_(p, findRow_(L.head, rec.ID), 'Tên nhân viên');
  const id = rec.ID || newId_();
  const now = new Date();
  const head = {
    ID: id, 'Ngày': rec['Ngày'], 'Tên Khách hàng': rec['Tên Khách hàng'], 'Địa chỉ Khách hàng': rec['Địa chỉ Khách hàng'],
    'Tên nhân viên': p.Hoten, 'Bộ phận': p.Phong,
  };
  if (!rec.ID) head['Thời gian'] = now; else head['Ngày cập nhật'] = now;
  writeRow_(L.head, 'ID', head, rec.ID);

  const existing = readTable_(L.detail, 'ID').rows.filter(r => r.IDT === id);
  (docs || []).forEach(d => {
    if (!d.dataUrl) return;
    const fileId = saveImage_(d.dataUrl, head['Tên Khách hàng'] + ' - ' + d.ten);
    const old = existing.find(e => e['Tên dịch vụ'] === d.ten);
    writeRow_(L.detail, 'ID', {
      ID: old ? old.ID : newId_(), IDT: id, 'Thời gian': old ? old['Thời gian'] : now, 'Ngày sử dụng': rec['Ngày'],
      'Tên Khách hàng': head['Tên Khách hàng'], 'Địa chỉ Khách hàng': head['Địa chỉ Khách hàng'],
      'Tên dịch vụ': d.ten, 'Hình ảnh': fileId, 'Nhóm dịch vụ': d.nhom, 'Tên nhân viên': p.Hoten, 'Bộ phận': p.Phong,
      'Ngày cập nhật': now,
    }, old ? old.ID : undefined);
  });
  return id;
}
function deleteLoan(token, kind, id) {
  const L = LOANS[kind]; own_(auth_(token, L.module, 'xoa'), findRow_(L.head, id), 'Tên nhân viên');
  readTable_(L.detail, 'ID').rows.filter(r => r.IDT === id).forEach(r => deleteRowByKey_(L.detail, 'ID', r.ID));
  return deleteRowByKey_(L.head, 'ID', id);
}
/** Ảnh nền đăng nhập tải lên từ máy: lưu vào Drive (thư mục WEBAPP_ANH_NEN), mở quyền xem bằng link để màn hình đăng nhập hiển thị được */
function uploadBg(token, dataUrl) {
  auth_(token, 'CẤU HÌNH CHUNG', 'sua');
  const m = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.*)$/); if (!m) throw new Error('Ảnh không hợp lệ');
  const it = DriveApp.getFoldersByName('WEBAPP_ANH_NEN'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('WEBAPP_ANH_NEN');
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'nen_' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss') + '.jpg'));
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e) { throw new Error('Đã lưu ảnh vào Drive nhưng không mở được quyền "Bất kỳ ai có đường liên kết" (tài khoản Google có thể bị chặn chia sẻ). Hãy mở thư mục WEBAPP_ANH_NEN trên Drive để chia sẻ ảnh rồi dán link.'); }
  return 'https://drive.google.com/file/d/' + f.getId() + '/view';
}
function saveImage_(dataUrl, name) {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + '.jpg');
  const it = DriveApp.getFoldersByName(UPLOAD_FOLDER_NAME);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(UPLOAD_FOLDER_NAME);
  return folder.createFile(blob).getId();   // file giữ riêng tư, chỉ xem qua web app
}
function getImage(token, fileId) {
  const me = auth_(token);
  if (/^data:/.test(fileId)) return fileId;
  // ảnh hồ sơ vay: chỉ người có quyền xem mục vay đó và (nếu không phải Admin) là người nhập hồ sơ mới mở được
  let ok = false, loanImg = false;   // ảnh không thuộc hồ sơ vay nào (vd logo bảng lãi suất) thì ai đăng nhập cũng xem được
  Object.keys(LOANS).forEach(k => { if (ok) return; const L = LOANS[k];
    const d = readTable_(L.detail, 'ID').rows.find(r => String(r['Hình ảnh'] || '') === String(fileId)); if (!d) return; loanImg = true;
    if ((me.xem || []).indexOf(L.module) < 0) return;
    const h = readTable_(L.head, 'ID').rows.find(r => sameKey_(r.ID, d.IDT)); ok = !h || isMine_(me, h['Tên nhân viên']); });
  if (loanImg && !ok) throw new Error('Bạn không có quyền xem ảnh này');
  const b = DriveApp.getFileById(fileId).getBlob();
  return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
}

function page_(rows, f) {
  const size = Math.min(+f.size || 50, 500), pg = Math.max(+f.page || 1, 1);
  return rows.slice((pg - 1) * size, pg * size);
}

// ===== ĐỌC SỐ THÀNH CHỮ =====
function docSo(n) {
  n = Math.round(Number(n) || 0);
  if (n === 0) return 'Không đồng';
  const cs = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', ' ngàn', ' triệu', ' tỷ', ' ngàn tỷ', ' triệu tỷ'];
  const doc3 = (x, full) => {
    const tr = Math.floor(x / 100), ch = Math.floor(x % 100 / 10), dv = x % 10; let s = '';
    if (full || tr) s += cs[tr] + ' trăm';
    if (ch === 0 && dv && (full || tr)) s += ' lẻ';
    if (ch === 1) s += ' mười'; else if (ch > 1) s += ' ' + cs[ch] + ' mươi';
    if (dv) s += ' ' + (dv === 1 && ch > 1 ? 'mốt' : dv === 5 && ch > 0 ? 'lăm' : cs[dv]);
    return s.trim();
  };
  const g = []; let t = n; while (t > 0) { g.push(t % 1000); t = Math.floor(t / 1000); }
  let out = [];
  for (let i = g.length - 1; i >= 0; i--) if (g[i]) out.push(doc3(g[i], i < g.length - 1) + units[i]);
  const s = out.join(' ').replace(/\s+/g, ' ').trim() + ' đồng';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ===== BẢNG LÃI SUẤT (cấu trúc mới, giống bảng lãi suất in của bưu điện) =====
/*
 * Sheet LAI_SUAT_TKBD, mỗi dòng một kỳ hạn:
 * STT | Kỳ hạn | Lãi cuối kỳ | Bậc thang 100tr-dưới 300tr | Ưu tiên 300tr-dưới 1 tỷ | Ưu tiên từ 5 tỷ | Nổi bật | Ngày áp dụng | Ghi chú
 *  - Các cột lãi lưu dạng số (%/năm), ví dụ 4.55. Ô trống = không áp dụng.
 *  - Nổi bật: các cột được tô vàng, ví dụ "1,2,3,4" (1 = Lãi cuối kỳ ... 4 = Từ 5 tỷ).
 *  - Ngày áp dụng: giống nhau ở mọi dòng. Ghi chú (dòng chú thích cuối bảng) ghi ở dòng đầu.
 *  - Dòng "Không kỳ hạn": lãi tiền gửi không kỳ hạn, ghi ở cột Lãi cuối kỳ.
 */
const RATE_SHEET = 'LAI_SUAT_TKBD';
const RATE_HEADERS = ['STT', 'Kỳ hạn', 'Lãi cuối kỳ', 'Bậc thang 100tr-dưới 300tr', 'Ưu tiên 300tr-dưới 1 tỷ', 'Ưu tiên từ 5 tỷ', 'Nổi bật', 'Ngày áp dụng', 'Ghi chú'];
const RATE_KEYS = ['r1', 'r2', 'r3', 'r4'];

function pct_(v) {
  if (v === '' || v === null || v === undefined) return '';
  if (typeof v === 'number') return v < 1 && v > 0 && String(v).length > 5 ? Math.round(v * 10000) / 100 : v;  // ô định dạng % của Sheets
  const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : '';
}

function getRates(token) {
  auth_(token, 'BẢNG LÃI SUẤT');
  const values = sheet_(RATE_SHEET).getDataRange().getValues();
  const h = values[0].map(x => String(x).trim());
  const legacy = h.indexOf('Ngày áp dụng') < 0;
  const rows = []; let date = '', note = '';
  for (let i = 1; i < values.length; i++) {
    const r = values[i]; const term = String(r[1] || '').trim();
    if (legacy) {
      if (!term) continue;
      if (/^Bảng lãi suất/i.test(term)) { const m = term.match(/(\d{1,2}\/\d{1,2}\/\d{4})/); if (m) date = ymd_(m[1]); continue; }
      if (/^Dịch vụ/i.test(term)) { note = term; continue; }
      if (/KHÔNG KỲ HẠN/i.test(term)) { rows.push({ term: 'Không kỳ hạn', r1: pct_(r[3] || r[2]), r2: '', r3: '', r4: '', hl: [] }); continue; }
      rows.push({ term, r1: pct_(r[2]), r2: '', r3: '', r4: pct_(r[3]), hl: [] });
    } else {
      if (!term) continue;
      if (!date && r[7]) date = ymd_(r[7]);
      if (!note && r[8]) note = String(r[8]);
      rows.push({ term, r1: pct_(r[2]), r2: pct_(r[3]), r3: pct_(r[4]), r4: pct_(r[5]),
        hl: String(r[6] || '').split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 4) });
    }
  }
  return { legacy, date, note, rows, logos: { left: (getConfig_('LOGO_LS_TRAI') || {}).src || '', right: (getConfig_('LOGO_LS_PHAI') || {}).src || '' } };
}
/** Ảnh hiển thị hai bên tiêu đề bảng lãi suất: link https:// (kể cả Google Drive) hoặc ảnh tải lên (đã thu nhỏ). */
function saveRateLogos(token, lg) {
  const p = auth_(token, 'BẢNG LÃI SUẤT', 'sua');
  [['left', 'LOGO_LS_TRAI'], ['right', 'LOGO_LS_PHAI']].forEach(([k, key]) => {
    const v = String((lg || {})[k] || '').trim();
    if (v && !/^https:\/\//i.test(v) && !/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/i.test(v)) throw new Error('Ảnh phải là link https:// hoặc ảnh tải lên');
    if (v.length > 47000) throw new Error('Ảnh quá lớn, hãy chọn ảnh nhỏ hơn hoặc dán link');
    setConfig_(key, { src: v }, p.MNV + ' - ' + p.Hoten);
  });
  return true;
}

/** Ghi đè toàn bộ sheet LAI_SUAT_TKBD bằng bảng mới. */
function saveRates(token, data) {
  auth_(token, 'BẢNG LÃI SUẤT', 'sua');
  if (!data || !data.rows || !data.rows.length) throw new Error('Bảng lãi suất trống');
  const d = toDate_(data.date);
  if (!(d instanceof Date)) throw new Error('Thiếu ngày áp dụng');
  const out = [RATE_HEADERS];
  data.rows.forEach((r, i) => {
    if (!String(r.term || '').trim()) return;
    out.push([i + 1, String(r.term).trim(), pct_(r.r1), pct_(r.r2), pct_(r.r3), pct_(r.r4),
      (r.hl || []).join(','), d, i === 0 ? (data.note || '') : '']);
  });
  const sh = sheet_(RATE_SHEET);
  sh.clearContents();
  sh.getRange(1, 1, out.length, RATE_HEADERS.length).setValues(out);
  sh.getRange(2, 3, out.length - 1, 4).setNumberFormat('0.00');
  sh.getRange(2, 8, out.length - 1, 1).setNumberFormat('dd/MM/yyyy');
  touch_(RATE_SHEET);
  return out.length - 1;
}

/**
 * Đọc ảnh bảng lãi suất bằng Claude (cần khoá ANTHROPIC_API_KEY trong Thuộc tính tập lệnh).
 * Chỉ trả kết quả để xem trước; người dùng xác nhận rồi mới gọi saveRates để ghi đè.
 */
function readRatesImage(token, dataUrl) {
  auth_(token, 'BẢNG LÃI SUẤT', 'sua');
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Chưa cấu hình ANTHROPIC_API_KEY trong Cài đặt dự án → Thuộc tính tập lệnh. Bạn vẫn có thể bấm "Sửa bảng" hoặc "Dán từ Excel".');
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) throw new Error('Ảnh không hợp lệ (chỉ nhận JPG, PNG, WEBP)');
  const rateStr = { type: 'string', description: 'Số phần trăm/năm dạng 4.55, hoặc chuỗi rỗng nếu ô trống' };
  const schema = {
    type: 'object', additionalProperties: false, required: ['ngay_ap_dung', 'ghi_chu', 'rows'],
    properties: {
      ngay_ap_dung: { type: 'string', description: 'Ngày áp dụng dạng dd/mm/yyyy' },
      ghi_chu: { type: 'string', description: 'Dòng chú thích dưới bảng, nếu có' },
      rows: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ky_han', 'lai_cuoi_ky', 'bac_thang', 'uu_tien_300tr', 'uu_tien_5ty', 'cot_to_vang'],
        properties: {
          ky_han: { type: 'string', description: 'Ví dụ "01 tháng"; dòng lãi không kỳ hạn ghi "Không kỳ hạn"' },
          lai_cuoi_ky: rateStr, bac_thang: rateStr, uu_tien_300tr: rateStr, uu_tien_5ty: rateStr,
          cot_to_vang: { type: 'array', items: { type: 'integer' }, description: 'Các cột lãi có nền tô vàng/nổi bật: 1 lãi cuối kỳ, 2 bậc thang 100tr, 3 ưu tiên 300tr, 4 ưu tiên 5 tỷ' },
        } } },
    },
  };
  const prompt = 'Ảnh là bảng lãi suất tiết kiệm bưu điện. Chép lại chính xác từng dòng kỳ hạn theo thứ tự từ trên xuống. ' +
    'Bốn cột lãi theo thứ tự: (1) tiết kiệm có kỳ hạn lĩnh lãi cuối kỳ, (2) bậc thang từ 100tr đến dưới 300tr, (3) khách ưu tiên từ 300tr đến dưới 1 tỷ, (4) khách ưu tiên từ 5 tỷ. ' +
    'Ghi số bằng dấu chấm thập phân, bỏ "%/năm". Ô trống thì để chuỗi rỗng. Dòng lãi tiền gửi không kỳ hạn (thường ở cuối, không ghi kỳ hạn) ghi ky_han "Không kỳ hạn" và đặt lãi vào lai_cuoi_ky. ' +
    'Ghi ngày áp dụng ở tiêu đề, dòng chú thích dưới bảng, và các cột có ô tô nền vàng ở mỗi dòng. Không thêm dòng nào không có trong ảnh.';
  const body = {
    model: 'claude-opus-5-5', max_tokens: 16000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    fallbacks: 'default',
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } },
      { type: 'text', text: prompt },
    ] }],
  };
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(body),
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
  });
  const code = res.getResponseCode(); const json = JSON.parse(res.getContentText() || '{}');
  if (code !== 200) throw new Error('Không đọc được ảnh (' + code + '): ' + ((json.error && json.error.message) || 'lỗi không rõ'));
  if (json.stop_reason === 'refusal') throw new Error('Hệ thống từ chối đọc ảnh này, vui lòng nhập tay');
  if (json.stop_reason === 'max_tokens') throw new Error('Ảnh quá nhiều dữ liệu, vui lòng cắt bớt ảnh');
  const text = (json.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const r = JSON.parse(text);
  return {
    date: ymd_(r.ngay_ap_dung), note: r.ghi_chu || '',
    rows: (r.rows || []).map(x => ({ term: x.ky_han, r1: pct_(x.lai_cuoi_ky), r2: pct_(x.bac_thang), r3: pct_(x.uu_tien_300tr), r4: pct_(x.uu_tien_5ty),
      hl: (x.cot_to_vang || []).filter(n => n >= 1 && n <= 4) })),
  };
}

// ===== CẤU HÌNH (sheet CAU_HINH: Khoá | Giá trị | Ngày cập nhật | Người cập nhật) =====
function configSheet_() {
  let sh = ss_().getSheetByName('CAU_HINH');
  if (!sh) { sh = ss_().insertSheet('CAU_HINH'); sh.appendRow(['Khoá', 'Giá trị', 'Ngày cập nhật', 'Người cập nhật']); }
  return sh;
}
function getConfig_(key) {
  let v; try { v = values_('CAU_HINH'); } catch (e) { configSheet_(); return null; }
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) { try { return JSON.parse(v[i][1]); } catch (e) { return null; } }
  return null;
}
function setConfig_(key, val, who) {
  const sh = configSheet_(); const v = sh.getDataRange().getValues();
  const json = JSON.stringify(val);
  if (json.length > 49000) throw new Error('Dữ liệu cấu hình quá lớn để lưu vào một ô Google Sheet (thường do ảnh logo). Hãy dùng ảnh nhỏ hơn hoặc dán link ảnh.');
  const row = [key, json, new Date(), who];
  sh.getRange(1, 2, sh.getMaxRows(), 1).setNumberFormat('@');   // giữ nguyên chữ JSON, không để Sheet tự đổi định dạng
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) { sh.getRange(i + 1, 1, 1, 4).setValues([row]); SpreadsheetApp.flush(); touch_('CAU_HINH'); return; }
  sh.appendRow(row); SpreadsheetApp.flush(); touch_('CAU_HINH');
}
/** Mẫu phiếu nhận quà: {donvi, quochieu, tieude, noidung, kyten} — nội dung dùng các trường {TEN_KH}, {SO_SO}... */
function saveReceiptTemplate(token, tpl) {
  const p = auth_(token, 'MẪU PHIẾU NHẬN QUÀ', 'sua');
  const clean = {};
  ['donvi', 'quochieu', 'tieude', 'noidung', 'kyten_trai', 'kyten_phai', 'coChu', 'logo'].forEach(k => { clean[k] = String(tpl[k] || '').slice(0, 5000); });
  const lu = String(tpl.logoUrl || '').trim();
  if (lu && !/^https:\/\//i.test(lu) && !/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/i.test(lu)) throw new Error('Logo phiếu phải là link https:// hoặc ảnh tải lên');
  if (lu.length > 45000) throw new Error('Ảnh logo phiếu quá lớn, hãy dùng ảnh nhỏ hơn hoặc dán link');
  clean.logoUrl = lu;
  setConfig_('MAU_PHIEU_QUA', clean, p.MNV + ' - ' + p.Hoten);
  return true;
}

/** Thông tin hiển thị cả trước khi đăng nhập (logo, tên app, đơn vị, phiên bản). Không chứa dữ liệu nhạy cảm. */
function publicInfo() {
  const c = getConfig_('THONG_TIN_APP') || {};
  return { logo: c.logo || '', tenApp: c.tenApp || '', donVi: c.donVi || '', theme: c.theme || 'lpb', bcDonVi: c.bcDonVi || '', bcTieuDeDS: c.bcTieuDeDS || '', bcTieuDeTH: c.bcTieuDeTH || '', bgs: Array.isArray(c.bgs) ? c.bgs : [], version: APP_VERSION };
}
function saveAppInfo(token, info) {
  const p = auth_(token, 'CẤU HÌNH CHUNG', 'sua');
  const logo = String(info.logo || '').trim();
  if (logo && !/^https:\/\//i.test(logo) && !/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/i.test(logo)) throw new Error('Logo phải là link https:// hoặc ảnh tải lên');
  if (logo.length > 45000) throw new Error('Ảnh logo quá lớn, hãy dùng ảnh nhỏ hơn hoặc dán link');
  setConfig_('THONG_TIN_APP', { logo, tenApp: String(info.tenApp || '').slice(0, 80), donVi: String(info.donVi || '').slice(0, 120), theme: ['lpb', 'navy', 'green', 'red'].indexOf(info.theme) >= 0 ? info.theme : 'lpb',
    bgs: (Array.isArray(info.bgs) ? info.bgs : []).map(x => String(x).trim().replace(/^http:\/\//i, 'https://')).filter(x => /^https:\/\//i.test(x) && x.length <= 600).slice(0, 20),
    bcDonVi: String(info.bcDonVi || '').slice(0, 1500), bcTieuDeDS: String(info.bcTieuDeDS || '').slice(0, 1000), bcTieuDeTH: String(info.bcTieuDeTH || '').slice(0, 1000) }, p.MNV + ' - ' + p.Hoten);
  return publicInfo();
}
