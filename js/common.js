// ===== 公共工具 =====
const DB_KEYS = {
  PRODUCTS: 'wh_products',
  INBOUND:  'wh_inbound',
  OUTBOUND: 'wh_outbound',
  ADJUST:   'wh_adjust',
  STOCKTAKE:'wh_stocktake',
  USER:     'wh_user',
};

function readDB(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); }
  catch (e) { return []; }
}
function writeDB(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}
function uuid() {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}
function now() { return new Date().toISOString(); }
function formatTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  const pad = n => n < 10 ? '0' + n : n;
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function today() { return formatTime(now()); }

// ===== 商品 CRUD =====
function getProducts() { return readDB(DB_KEYS.PRODUCTS); }
function saveProducts(list) { writeDB(DB_KEYS.PRODUCTS, list); }
function addProduct(p) {
  const list = getProducts();
  p.id = uuid();
  p.createdAt = now();
  list.push(p);
  saveProducts(list);
  return p;
}
function updateProduct(id, patch) {
  const list = getProducts();
  const i = list.findIndex(x => x.id === id);
  if (i >= 0) { list[i] = { ...list[i], ...patch }; saveProducts(list); }
}
function deleteProduct(id) {
  saveProducts(getProducts().filter(x => x.id !== id));
}
function findProduct(id) { return getProducts().find(x => x.id === id); }

// ===== 库存计算 =====
function getStock(productId) {
  const inSum  = readDB(DB_KEYS.INBOUND).filter(x => x.productId === productId).reduce((s, x) => s + Number(x.qty || 0), 0);
  const outSum = readDB(DB_KEYS.OUTBOUND).filter(x => x.productId === productId).reduce((s, x) => s + Number(x.qty || 0), 0);
  const adjSum = readDB(DB_KEYS.ADJUST).filter(x => x.productId === productId).reduce((s, x) => s + Number(x.qty || 0), 0);
  return inSum - outSum + adjSum;
}

// ===== 入库 / 出库 / 调整 =====
function addInbound(record) {
  const list = readDB(DB_KEYS.INBOUND);
  record.id = uuid();
  record.createdAt = now();
  list.push(record);
  writeDB(DB_KEYS.INBOUND, list);
  return record;
}
function addOutbound(record) {
  const list = readDB(DB_KEYS.OUTBOUND);
  record.id = uuid();
  record.createdAt = now();
  list.push(record);
  writeDB(DB_KEYS.OUTBOUND, list);
  return record;
}
function addAdjust(record) {
  const list = readDB(DB_KEYS.ADJUST);
  record.id = uuid();
  record.createdAt = now();
  list.push(record);
  writeDB(DB_KEYS.ADJUST, list);
  return record;
}

// ===== 登录态 =====
function checkLogin() {
  const u = localStorage.getItem(DB_KEYS.USER);
  if (!u) { location.href = 'login.html'; return null; }
  return JSON.parse(u);
}
function logout() {
  localStorage.removeItem(DB_KEYS.USER);
  location.href = 'login.html';
}

// ===== Toast =====
function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ===== 弹窗 =====
function showModal({ title, body, onOk, okText = '确定', cancelText = '取消', showCancel = true }) {
  const mask = document.createElement('div');
  mask.className = 'modal-mask';
  mask.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <span>${title}</span>
        <button class="modal-close">&times;</button>
      </div>
      <div class="modal-body">${body}</div>
      <div class="modal-footer">
        ${showCancel ? `<button class="btn modal-cancel">${cancelText}</button>` : ''}
        <button class="btn btn-primary modal-ok">${okText}</button>
      </div>
    </div>
  `;
  document.body.appendChild(mask);
  const close = () => mask.remove();
  mask.querySelector('.modal-close').onclick = close;
  const cancelBtn = mask.querySelector('.modal-cancel');
  if (cancelBtn) cancelBtn.onclick = close;
  mask.querySelector('.modal-ok').onclick = () => {
    if (onOk) {
      const r = onOk();
      if (r === false) return; // 不关闭
    }
    close();
  };
  mask.addEventListener('click', e => { if (e.target === mask) close(); });
  return mask;
}

// ===== 渲染顶部导航 =====
function renderNavbar(activeKey) {
  const user = checkLogin();
  if (!user) return;
  const links = [
    { k: 'home',       t: '首页',     h: 'index.html' },
    { k: 'products',   t: '商品管理', h: 'products.html' },
    { k: 'inbound',    t: '入库',     h: 'inbound.html' },
    { k: 'outbound',   t: '出库',     h: 'outbound.html' },
    { k: 'inventory',  t: '库存查询', h: 'inventory.html' },
    { k: 'stocktaking',t: '盘点',     h: 'stocktaking.html' },
  ];
  return `
    <nav class="navbar">
      <div class="flex gap-16">
        <span class="logo">📦 仓库管理系统</span>
        <span class="nav-links">
          ${links.map(l => `<a href="${l.h}" class="${activeKey === l.k ? 'active' : ''}">${l.t}</a>`).join('')}
        </span>
      </div>
      <div class="flex gap-12">
        <span class="user">👤 ${user.name}</span>
        <a href="javascript:logout()" class="text-muted">退出</a>
      </div>
    </nav>
  `;
}

// ===== 演示数据初始化（首次访问） =====
function seedIfEmpty() {
  if (getProducts().length > 0) return;
  const samples = [
    { name: 'iPhone 15 充电线', sku: 'SKU-CBL-001', unit: '根',  minStock: 20, shelf: 'A-01-03' },
    { name: '蓝牙耳机',       sku: 'SKU-EAR-002', unit: '个',  minStock: 15, shelf: 'A-02-01' },
    { name: 'A4 复印纸',       sku: 'SKU-PAP-003', unit: '包',  minStock: 50, shelf: 'B-01-05' },
    { name: '中性笔（黑）',    sku: 'SKU-PEN-004', unit: '支',  minStock: 100,shelf: 'B-02-02' },
    { name: '矿泉水 550ml',   sku: 'SKU-WAT-005', unit: '瓶',  minStock: 30, shelf: 'C-01-01' },
  ];
  samples.forEach(s => addProduct(s));
  // 演示入库：让前两个有库存
  addInbound({ productId: getProducts()[0].id, qty: 50, source: '采购', remark: '首批到货', createdAt: now() });
  addInbound({ productId: getProducts()[1].id, qty: 8,  source: '采购', remark: '', createdAt: now() });
  addInbound({ productId: getProducts()[2].id, qty: 80, source: '采购', remark: '', createdAt: now() });
  addInbound({ productId: getProducts()[3].id, qty: 200,source: '采购', remark: '', createdAt: now() });
  addInbound({ productId: getProducts()[4].id, qty: 60, source: '采购', remark: '', createdAt: now() });
  // 让蓝牙耳机模拟低于预警（当前 8，预警 15）
}
