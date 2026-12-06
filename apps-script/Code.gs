/**
 * WEB APP DỊCH VỤ TIẾT KIỆM - BĐ THIỆU HOÁ
 * Backend Google Apps Script, đọc/ghi trực tiếp vào Google Sheet
 * "CÁC DỊCH VỤ TIẾT KIỆM_THIỆU HOÁ 2024".
 *
 * Cài đặt: xem file HUONG_DAN.md
 */

// ===== CẤU HÌNH =====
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
  LAI_SUAT_TKBD: { key: 'Kỳ hạn', module: 'BẢNG LÃI SUẤT' },
  Thang_gui:     { key: 'Kỳ hạn', module: 'BẢNG LÃI SUẤT' },
};
const LOANS = {
  camco:  { head: 'TH_VAYCAMCO',  detail: 'CT_VAYCAMCO',  dm: 'DM_VAYCAMCO',  module: 'VAY CẦM CỐ' },
  huutri: { head: 'TH_VAYHUUTRI', detail: 'CT_VAYHUUTRI', dm: 'DM_VAYHUUTRI', module: 'VAY HƯU TRÍ' },
};
const ALL_MODULES = ['PHÁT SINH TKBD', 'QUÀ TẶNG TKBD', 'BÁO CÁO QUÀ TẶNG', 'VAY CẦM CỐ', 'VAY HƯU TRÍ',
  'DASHBOARD', 'DANH SÁCH NHÂN VIÊN', 'CHƯƠNG TRÌNH QUÀ TẶNG', 'DANH MỤC QUÀ TẶNG',
  'DANH MỤC VAY CẦM CỐ', 'DANH MỤC VAY HƯU TRÍ', 'BẢNG LÃI SUẤT'];

// ===== WEB =====
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Dịch vụ Tiết kiệm - BĐ Thiệu Hoá')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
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
function fmtCell_(v) {
  if (v instanceof Date) {
    const hasTime = v.getHours() || v.getMinutes() || v.getSeconds();
    return Utilities.formatDate(v, tz_(), hasTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  return v;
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
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function num_(v) {
  if (typeof v === 'number') return v;
  return Number(String(v || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
}

/** Đọc toàn bộ sheet thành mảng object (bỏ dòng trống theo cột khoá). */
function readTable_(name, keyCol, skip) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const o = { _row: i + 1 };
    headers.forEach((h, j) => { if (h && !(skip || []).includes(h)) o[h] = fmtCell_(values[i][j]); });
    if (keyCol && (o[keyCol] === '' || o[keyCol] === undefined)) continue;
    rows.push(o);
  }
  return { headers: headers.filter(h => h && !(skip || []).includes(h)), rows };
}

function writeRow_(name, keyCol, rec, originalKey) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const kIdx = headers.indexOf(keyCol);
  const lookup = originalKey !== undefined && originalKey !== '' ? originalKey : rec[keyCol];
  let rowNum = -1;
  if (lookup !== undefined && lookup !== '') {
    for (let i = 1; i < values.length; i++) if (String(values[i][kIdx]) === String(lookup)) { rowNum = i + 1; break; }
  }
  const dateCols = /ngày|ngaysinh|thời gian/i;
  const build = (old) => headers.map((h, j) => {
    if (!(h in rec)) return old ? old[j] : '';
    const v = rec[h];
    if (h !== 'Ngày cập nhật' && dateCols.test(h) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) {
      return v.length > 10 ? new Date(v.replace(' ', 'T')) : toDate_(v);
    }
    return v;
  });
  if (rowNum > 0) {
    sh.getRange(rowNum, 1, 1, headers.length).setValues([build(values[rowNum - 1])]);
  } else {
    // ghi vào dòng trống đầu tiên của cột khoá (sheet danh mục có nhiều dòng trống), nếu không thì nối cuối
    let target = -1;
    if (kIdx >= 0 && values.length < 200) {
      for (let i = 1; i < values.length; i++) if (values[i].every(c => c === '' || c === null)) { target = i + 1; break; }
    }
    const row = build(null);
    if (target > 0) sh.getRange(target, 1, 1, headers.length).setValues([row]);
    else sh.appendRow(row);
  }
  return true;
}

function deleteRowByKey_(name, keyCol, key) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const kIdx = values[0].map(h => String(h).trim()).indexOf(keyCol);
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][kIdx]) === String(key)) { sh.deleteRow(i + 1); return true; }
  }
  throw new Error('Không tìm thấy bản ghi ' + key);
}

// ===== ĐĂNG NHẬP & PHÂN QUYỀN =====
/*
 * Hai vai trò (cột QuyenAppsheet trong DSNV):
 *  - Admin: toàn quyền mọi mục; quản lý nhân viên, mật khẩu, phân quyền; sửa/xoá mọi bản ghi.
 *  - User (Nhân viên): chỉ dùng các mục được tick trong 4 cột Quyenxem/Quyenthem/Quyensua/Quyenxoa;
 *    chỉ sửa/xoá được bản ghi do chính mình nhập; không vào được Danh sách nhân viên;
 *    tự đổi được mật khẩu của mình.
 */
const ADMIN_ONLY = ['DANH SÁCH NHÂN VIÊN'];
function splitPerm_(s) { return String(s || '').split(',').map(x => x.trim()).filter(Boolean); }
function expandPerm_(list) {
  // dữ liệu cũ dùng tên ngắn như "QUÀ TẶNG" -> khớp mọi module bắt đầu bằng tên đó
  const out = new Set();
  list.forEach(p => ALL_MODULES.forEach(m => { if (m === p || m.indexOf(p) === 0) out.add(m); }));
  return Array.from(out).filter(m => ADMIN_ONLY.indexOf(m) < 0);
}
function profile_(nv) {
  const isAdmin = String(nv.QuyenAppsheet) === 'Admin';
  return {
    MNV: nv.MNV, Hoten: String(nv.Hoten).trim(), Chucvu: nv.Chucvu, Phong: nv.Phong, admin: isAdmin,
    role: isAdmin ? 'Admin' : 'Nhân viên',
    xem: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyenxem)),
    them: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyenthem)),
    sua: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyensua)),
    xoa: isAdmin ? ALL_MODULES : expandPerm_(splitPerm_(nv.Quyenxoa)),
  };
}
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
  const { rows } = readTable_('DSNV', 'MNV');
  const u = String(user || '').trim().toLowerCase();
  const nv = rows.find(r => (String(r.MNV).toLowerCase() === u || (r.Email && String(r.Email).toLowerCase() === u)) && String(r.MK) === String(pass));
  if (!nv) throw new Error('Sai mã nhân viên/email hoặc mật khẩu');
  if (!active_(nv)) throw new Error('Tài khoản đã ngừng hoạt động');
  const ms = remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 3600e3;
  return { token: makeToken_(nv.MNV, ms), user: profile_(nv) };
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
  if (p.admin || !row) return;
  const v = String(row[field] || '');
  if (v.indexOf(p.MNV) !== 0 && v !== p.Hoten) throw new Error('Nhân viên chỉ được sửa/xoá bản ghi do chính mình nhập');
}
function findRow_(name, id) { return readTable_(name, 'ID').rows.find(r => String(r.ID) === String(id)); }

function changePassword(token, oldPass, newPass) {
  const p = auth_(token);
  if (!newPass || String(newPass).length < 4) throw new Error('Mật khẩu mới cần ít nhất 4 ký tự');
  const nv = readTable_('DSNV', 'MNV').rows.find(r => String(r.MNV) === String(p.MNV));
  if (String(nv.MK) !== String(oldPass)) throw new Error('Mật khẩu hiện tại không đúng');
  writeRow_('DSNV', 'MNV', { MNV: p.MNV, MK: String(newPass) }, p.MNV);
  return true;
}

// ===== DỮ LIỆU DÙNG CHUNG =====
function bootstrap(token) {
  const me = auth_(token);
  const home = readTable_('Home', 'Module').rows.map(r => ({ group: r.Group, module: r.Module, desc: r.Mota }));
  return {
    home,
    gifts: readTable_('TKBD_QUA_TANG', 'Tên quà tặng').rows.map(r => r['Tên quà tặng']),
    programs: readTable_('CHUONG_TRINH', 'Tên chương trình').rows.map(r => ({ name: r['Tên chương trình'], active: r.Set === 'Có hiệu lực' })),
    terms: readTable_('Thang_gui', 'Kỳ hạn').rows.map(r => r['Kỳ hạn']),
    staff: readTable_('DSNV', 'MNV').rows.map(r => ({ MNV: r.MNV, Hoten: String(r.Hoten).trim(), Phong: r.Phong })),
    modules: ALL_MODULES,
    me,
    appUrl: ScriptApp.getService().getUrl(),
  };
}

// ===== BẢNG DANH MỤC (CRUD chung) =====
function listTable(token, name) {
  const cfg = TABLES[name]; if (!cfg) throw new Error('Bảng không hợp lệ');
  auth_(token, cfg.module, 'xem');
  return readTable_(name, cfg.key, cfg.skip);
}
function saveTable(token, name, rec, originalKey) {
  const cfg = TABLES[name]; if (!cfg) throw new Error('Bảng không hợp lệ');
  auth_(token, cfg.module, originalKey ? 'sua' : 'them');
  if (!rec[cfg.key]) throw new Error('Thiếu ' + cfg.key);
  if (name === 'DSNV') { if (!rec.MK) delete rec.MK; CacheService.getScriptCache().remove('p_' + (originalKey || rec.MNV)); }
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
  auth_(token, 'PHÁT SINH TKBD');
  f = f || {};
  let rows = readTable_('DATAS_TKBD', 'ID').rows;
  rows = rows.filter(r => {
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
  const p = auth_(token, 'PHÁT SINH TKBD', rec.ID ? 'sua' : 'them');
  const out = {
    'Ngày nhập': rec['Ngày nhập'], 'Dạng NX': rec['Dạng NX'], 'Tổng tiền': num_(rec['Tổng tiền']),
    'Thành chữ': docSo(num_(rec['Tổng tiền'])),
  };
  if (!rec.ID) {
    out.ID = newId_();
    out['Dấu thời gian'] = new Date();
    out['Tên đăng nhập'] = p.MNV + ' - ' + p.Hoten;
  } else { own_(p, findRow_('DATAS_TKBD', rec.ID), 'Tên đăng nhập'); out.ID = rec.ID; }
  writeRow_('DATAS_TKBD', 'ID', out, rec.ID);
  return out.ID;
}
function deleteTKBD(token, id) { own_(auth_(token, 'PHÁT SINH TKBD', 'xoa'), findRow_('DATAS_TKBD', id), 'Tên đăng nhập'); return deleteRowByKey_('DATAS_TKBD', 'ID', id); }

// ===== QUÀ TẶNG TKBD =====
function listKM(token, f) {
  auth_(token, 'QUÀ TẶNG TKBD');
  f = f || {};
  const q = (f.q || '').toLowerCase();
  let rows = readTable_('TKBD_DATA_KM', 'ID').rows.filter(r => {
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
  const p = auth_(token, 'QUÀ TẶNG TKBD', rec.ID ? 'sua' : 'them');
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
  if (!rec.ID) {
    // chặn trùng sổ
    const dup = readTable_('TKBD_DATA_KM', 'ID').rows.find(r => String(r['Sổ sổ thẻ']) === String(out['Sổ sổ thẻ']) && ymd_(r['Ngày gửi']) === ymd_(rec['Ngày gửi']));
    if (dup) throw new Error('Sổ ' + out['Sổ sổ thẻ'] + ' đã nhận quà ngày này (' + dup['Tên Khách hàng'] + ')');
    out.ID = newId_();
    out['Dấu thời gian'] = new Date();
    out['Tên đăng nhập'] = p.MNV + ' - ' + p.Hoten;
  } else {
    own_(p, findRow_('TKBD_DATA_KM', rec.ID), 'Tên đăng nhập');
    out.ID = rec.ID;
    out['Ngày cập nhật'] = new Date();
  }
  if (rec['File in']) out['File in'] = rec['File in'];
  writeRow_('TKBD_DATA_KM', 'ID', out, rec.ID);
  return out.ID;
}
function markPrinted(token, id) {
  auth_(token, 'QUÀ TẶNG TKBD', 'xem');
  return writeRow_('TKBD_DATA_KM', 'ID', { ID: id, 'File in': 'OK' }, id);
}
function deleteKM(token, id) { own_(auth_(token, 'QUÀ TẶNG TKBD', 'xoa'), findRow_('TKBD_DATA_KM', id), 'Tên đăng nhập'); return deleteRowByKey_('TKBD_DATA_KM', 'ID', id); }

// ===== BÁO CÁO QUÀ TẶNG =====
function reportGifts(token, from, to) {
  auth_(token, 'BÁO CÁO QUÀ TẶNG');
  const rows = readTable_('TKBD_DATA_KM', 'ID').rows.filter(r => { const d = ymd_(r['Ngày gửi']); return d >= from && d <= to; });
  rows.sort((a, b) => ymd_(a['Ngày gửi']).localeCompare(ymd_(b['Ngày gửi'])) || String(a['Dấu thời gian']).localeCompare(String(b['Dấu thời gian'])));
  return rows.map(r => ({
    ten: r['Tên Khách hàng'], so: r['Sổ sổ thẻ'], tien: num_(r['Số tiền gửi']), kyhan: r['Kỳ hạn'],
    ngay: ymd_(r['Ngày gửi']), qua: r['Loại quà tặng'], tt: r['Trạng thái'] || '', ct: r['Tên chương trình'] || '',
  }));
}

// ===== DASHBOARD =====
function dashboard(token) {
  auth_(token, 'DASHBOARD');
  const tk = readTable_('DATAS_TKBD', 'ID').rows;
  const km = readTable_('TKBD_DATA_KM', 'ID').rows;
  return {
    tkbd: tk.map(r => [ymd_(r['Ngày nhập']), r['Dạng NX'], num_(r['Tổng tiền'])]),
    km: km.map(r => [ymd_(r['Ngày gửi']), r['Loại quà tặng'] || '', num_(r['Số tiền gửi']), r['Tên chương trình'] || '', String(r['Tên đăng nhập'] || '').split(' - ')[1] || '']),
  };
}

// ===== HỒ SƠ VAY (cầm cố / hưu trí): TH_ = hồ sơ, CT_ = từng ảnh giấy tờ =====
function listLoans(token, kind) {
  const L = LOANS[kind]; auth_(token, L.module);
  const heads = readTable_(L.head, 'ID').rows;
  const det = readTable_(L.detail, 'ID').rows;
  const cnt = {}; det.forEach(d => { if (d['Hình ảnh']) cnt[d.IDT] = (cnt[d.IDT] || 0) + 1; });
  const dm = readTable_(L.dm, 'Loại hồ sơ', ['Ảnh mẫu']).rows.map(r => ({ ten: r['Loại hồ sơ'], nhom: r['Nhóm'] }));
  heads.forEach(h => { h._docs = cnt[h.ID] || 0; });
  heads.sort((a, b) => String(b['Thời gian']).localeCompare(String(a['Thời gian'])));
  return { rows: heads, dm };
}
function getLoan(token, kind, id) {
  const L = LOANS[kind]; auth_(token, L.module);
  const head = readTable_(L.head, 'ID').rows.find(r => r.ID === id);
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
function saveImage_(dataUrl, name) {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + '.jpg');
  const it = DriveApp.getFoldersByName(UPLOAD_FOLDER_NAME);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(UPLOAD_FOLDER_NAME);
  return folder.createFile(blob).getId();   // file giữ riêng tư, chỉ xem qua web app
}
function getImage(token, fileId) {
  auth_(token);
  if (/^data:/.test(fileId)) return fileId;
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
