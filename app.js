const STORAGE_KEY = 'vira-phone-shop-pos-v1';
const DRAFT_KEY = 'vira-phone-shop-pos-draft-v1';
const EXCHANGE_RATE = 4100;
const khmerMonths = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
const initialState = {
  settings: { shopName: 'Vira Phone Shop', phone: '', address: '', adminPin: '1234', currency: 'USD', language: 'dual', theme: 'light' },
  currentUser: 'u1',
  users: [
    { id: 'u1', name: 'សុភា', username: 'sophea', role: 'admin' },
    { id: 'u2', name: 'ដារ៉ា', username: 'dara', role: 'cashier' }
  ],
  products: [
    { id: 'p1', name: 'iPhone 15 Pro Max', sku: 'PH-001', category: 'ទូរស័ព្ទ', price: 1199, cost: 980, stock: 8, lowStock: 3, icon: '📱', imeis: [], warrantyMonths: 12 },
    { id: 'p2', name: 'Samsung Galaxy S24', sku: 'PH-002', category: 'ទូរស័ព្ទ', price: 899, cost: 720, stock: 12, lowStock: 3, icon: '📱', imeis: [], warrantyMonths: 12 },
    { id: 'p3', name: 'iPhone 14', sku: 'PH-003', category: 'ទូរស័ព្ទ', price: 699, cost: 540, stock: 5, lowStock: 3, icon: '📱', imeis: [], warrantyMonths: 12 },
    { id: 'p4', name: 'AirPods Pro 2', sku: 'AC-001', category: 'គ្រឿងបន្លាស់', price: 249, cost: 175, stock: 17, lowStock: 5, icon: '🎧', imeis: [], warrantyMonths: 3 },
    { id: 'p5', name: 'iPhone Case', sku: 'AC-002', category: 'គ្រឿងបន្លាស់', price: 18, cost: 6, stock: 24, lowStock: 8, icon: '📦', imeis: [], warrantyMonths: 0 },
    { id: 'p6', name: '20W Charger', sku: 'AC-003', category: 'គ្រឿងបន្លាស់', price: 25, cost: 11, stock: 3, lowStock: 5, icon: '🔌', imeis: [], warrantyMonths: 3 },
    { id: 'p7', name: 'Samsung Galaxy A55', sku: 'PH-004', category: 'ទូរស័ព្ទ', price: 449, cost: 350, stock: 9, lowStock: 3, icon: '📱', imeis: [], warrantyMonths: 12 },
    { id: 'p8', name: 'USB-C Cable', sku: 'AC-004', category: 'គ្រឿងបន្លាស់', price: 12, cost: 4, stock: 31, lowStock: 10, icon: '🔌', imeis: [], warrantyMonths: 3 }
  ],
  customers: [
    { id: 'c1', name: 'វិសាល', phone: '012 888 111', email: 'visal@example.com', points: 240, joined: '2025-01-12' },
    { id: 'c2', name: 'សុភ័ក្ត្រ', phone: '096 555 2222', email: '', points: 120, joined: '2025-02-02' },
    { id: 'c3', name: 'មាលា', phone: '010 333 444', email: 'maly@example.com', points: 85, joined: '2025-02-18' }
  ],
  invoices: [],
  stockLogs: [],
  ledger: [],
  shifts: [],
  currentShift: null,
  audit: [],
  cart: [],
  activeCategory: 'ទាំងអស់',
  adminPin: null
};

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return structuredClone(initialState);
    const parsed = JSON.parse(stored);
    return { ...structuredClone(initialState), ...parsed, settings: { ...initialState.settings, ...(parsed.settings || {}) } };
  } catch (error) {
    console.error('Unable to load POS data from this browser.', error);
    return structuredClone(initialState);
  }
}
let state = loadState();
let activeView = 'dashboard';
let invoiceFilter = '';
let invoiceStatus = 'all';
let inventoryFilter = '';
let inventoryStatus = 'all';
let customerFilter = '';
let reportPeriod = 'month';
let printSize = 'a4';
let scanStream = null;
let scanFrame = null;
window.salePaymentMethod = 'cash';
window.saleInstallment = false;
window.saleDownPayment = null;
window.saleMonths = '3';
window.saleCredit = false;
window.saleRateType = 'annual';

function validPhone(value) {
  const phone = String(value || '').trim().replace(/[\s().-]/g, '');
  return /^(?:0\d{8,9}|\+?[1-9]\d{7,14})$/.test(phone);
}
function validIMEI(value) {
  const serial = String(value || '').trim();
  if (/^\d{15}$/.test(serial)) {
    let sum = 0;
    for (let i = 0; i < serial.length; i++) {
      let digit = Number(serial[i]);
      if (i % 2 === 1) { digit *= 2; if (digit > 9) digit -= 9; }
      sum += digit;
    }
    return sum % 10 === 0;
  }
  return /^[A-Za-z0-9][A-Za-z0-9-]{3,31}$/.test(serial);
}
function saveSaleDraft() {
  const values = {};
  ['sale-customer', 'sale-discount', 'payment-method', 'installment-toggle', 'credit-toggle', 'down-payment', 'installment-rate-type', 'installment-rate', 'installment-months', 'service-fee', 'admin-fee', 'credit-down-payment', 'credit-due-date', 'sale-national-id', 'sale-imei', 'sale-guarantor-name', 'sale-guarantor-phone'].forEach(id => {
    const input = document.getElementById(id);
    if (input) values[id] = input.type === 'checkbox' ? input.checked : input.value;
  });
  document.addEventListener('focusout', event => {
    const input = event.target;
    if (input.matches('input[type="tel"]')) {
      const invalid = input.value.trim() && !validPhone(input.value);
      input.setCustomValidity(invalid ? 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ / Invalid phone number.' : '');
      input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    } else if (input.id === 'sale-imei' && input.value.trim()) {
      const valid = validIMEI(input.value) && state.products.some(product => (product.imeis || []).includes(input.value.trim()));
      input.setCustomValidity(valid ? '' : 'IMEI/Serial មិនត្រឹមត្រូវ ឬមិនមានក្នុងស្តុក / Invalid or not in stock.');
      input.setAttribute('aria-invalid', valid ? 'false' : 'true');
    }
  }, true);
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(values)); } catch (error) { console.error('Unable to save the current sale draft.', error); }
}
function restoreSaleDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}');
    window.saleCustomer = draft['sale-customer'] || '';
    window.saleDiscount = Number(draft['sale-discount'] || 0);
    window.salePaymentMethod = draft['payment-method'] || 'cash';
    window.saleInstallment = Boolean(draft['installment-toggle']);
    window.saleCredit = Boolean(draft['credit-toggle']);
    window.saleDownPayment = draft['down-payment'] === undefined ? null : Number(draft['down-payment']);
    window.saleRate = Number(draft['installment-rate'] || 12);
    window.saleRateType = draft['installment-rate-type'] || 'annual';
    window.saleMonths = String(draft['installment-months'] || '3');
    window.saleServiceFee = Number(draft['service-fee'] || 0);
    window.saleAdminFee = Number(draft['admin-fee'] || 0);
    window.creditDownPayment = Number(draft['credit-down-payment'] || 0);
    window.creditDueDate = draft['credit-due-date'] || '';
    window.saleNationalId = draft['sale-national-id'] || '';
    window.saleIMEI = draft['sale-imei'] || '';
    window.saleGuarantorName = draft['sale-guarantor-name'] || '';
    window.saleGuarantorPhone = draft['sale-guarantor-phone'] || '';
  } catch (error) { console.error('Unable to restore the current sale draft.', error); }
}
function clearSaleDraft() {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch (error) { console.error('Unable to clear the submitted sale draft.', error); }
}
function updateLanguageButton() {
  const button = document.getElementById('language-toggle');
  const labels = { dual: 'ខ្មែរ / English', km: 'ខ្មែរ', en: 'English' };
  if (button) button.textContent = labels[state.settings.language] || labels.dual;
  document.documentElement.dataset.language = state.settings.language || 'dual';
  document.body.classList.toggle('dark-theme', state.settings.theme === 'dark');
}
function audit(action, details) {
  state.audit ||= [];
  state.audit.unshift({ date: new Date().toISOString(), action, details, user: currentUser()?.name || 'unknown' });
  state.audit = state.audit.slice(0, 500);
}

const viewNames = {
  dashboard: 'ផ្ទាំងគ្រប់គ្រង', sales: 'លក់ទំនិញ POS', inventory: 'ស្តុក និង IMEI', invoices: 'វិក្កយបត្រ',
  customers: 'អតិថិជន និងធានា', installments: 'បង់រំលស់', credit: 'លក់ជំពាក់', finance: 'ចំណូល-ចំណាយ',
  reports: 'របាយការណ៍ហិរញ្ញវត្ថុ', settings: 'ការកំណត់ និងអ្នកប្រើប្រាស់'
};
const root = document.getElementById('view-root');
const modalRoot = document.getElementById('modal-root');

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateSidebarBadges();
  } catch (error) {
    console.error('Unable to save POS data in this browser.', error);
    showToast('មិនអាចរក្សាទុកទិន្នន័យបានទេ។ សូមពិនិត្យទំហំផ្ទុក browser។');
  }
}
function uid(prefix) { return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; }
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function money(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: state.settings.currency || 'USD', maximumFractionDigits: 2 }).format(Number(value || 0));
}
function dateKey(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function displayDate(value, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const dateText = `${date.getDate()} ${khmerMonths[date.getMonth()]} ${date.getFullYear()}`;
  return includeTime ? `${dateText}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` : dateText;
}
function currentUser() { return state.users.find(user => user.id === state.currentUser) || state.users[0]; }
function isAdmin() { return currentUser()?.role === 'admin'; }
function roleName(role) { return role === 'admin' ? 'អ្នកគ្រប់គ្រង' : role === 'manager' ? 'អ្នកគ្រប់គ្រងស្តុក' : 'អ្នកលក់'; }
function statusPill(status) {
  const labels = { paid: ['បានបង់', ''], pending: ['មិនទាន់បង់', 'warning'], partial: ['បង់ខ្លះ', 'warning'], overdue: ['ហួសកំណត់', 'danger'], voided: ['បានបោះបង់', 'danger'] };
  const [label, className] = labels[status] || ['មិនស្គាល់', 'neutral'];
  return `<span class="pill ${className}">${label}</span>`;
}
function updateSidebarBadges() {
  const low = state.products.filter(product => product.stock <= product.lowStock).length;
  const due = state.invoices.reduce((sum, invoice) => sum + (invoice.schedule || []).filter(item => item.status !== 'paid' && item.dueDate <= dateKey()).length, 0);
  document.getElementById('nav-low-stock').textContent = low;
  document.getElementById('nav-due').textContent = due;
  document.getElementById('notification-dot').style.display = low || due ? 'block' : 'none';
  const user = currentUser();
  document.getElementById('profile-name').textContent = user?.name || '';
  document.getElementById('profile-role').textContent = roleName(user?.role);
  document.getElementById('profile-avatar').textContent = (user?.name || 'S').slice(0, 1);
  document.querySelector('.top-avatar').textContent = (user?.name || 'S').slice(0, 1);
}
function showToast(message) {
  const host = document.getElementById('toast-root');
  host.innerHTML = `<div class="toast">${escapeHtml(message)}</div>`;
  window.setTimeout(() => { host.innerHTML = ''; }, 3000);
}
function navigate(view) {
  if (!viewNames[view]) return;
  activeView = view;
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  document.getElementById('breadcrumb-current').textContent = viewNames[view];
  document.getElementById('sidebar').classList.remove('open');
  render();
}
function pageHeading(title, subtitle, actions = '') {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;
}
function statCard(title, value, icon, tone, foot) {
  return `<div class="stat-card"><div class="stat-top"><span>${title}</span><span class="stat-icon ${tone || ''}">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot || ''}</div></div>`;
}
function recentInvoices(limit = 5) { return [...state.invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit); }
function activeInvoices() { return state.invoices.filter(invoice => invoice.status !== 'voided'); }
function serialInUse(serial, exceptProductId = '') {
  return state.products.some(product => product.id !== exceptProductId && (product.imeis || []).includes(serial))
    || activeInvoices().some(invoice => invoice.items.some(item => item.imei === serial));
}
function invoicesTableRows(invoices) {
  if (!invoices.length) return `<tr><td class="table-empty" colspan="7">មិនទាន់មានវិក្កយបត្រនៅឡើយទេ</td></tr>`;
  return invoices.map(invoice => {
    const customer = state.customers.find(item => item.id === invoice.customerId);
    return `<tr><td><b>${escapeHtml(invoice.id)}</b></td><td>${escapeHtml(customer?.name || invoice.customerName || 'អតិថិជនទូទៅ')}</td><td>${displayDate(invoice.createdAt, true)}</td><td>${escapeHtml(invoice.paymentLabel || invoice.paymentMethod)}</td><td>${money(invoice.total)}</td><td>${statusPill(invoice.status)}</td><td><div class="row-actions"><button class="action-link" data-action="invoice-detail" data-id="${invoice.id}">មើល</button><button class="action-link" data-action="print-invoice" data-id="${invoice.id}">ព្រីន</button></div></td></tr>`;
  }).join('');
}
function chartSvg(days = 7) {
  const dates = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    dates.push(dateKey(d));
  }
  const values = dates.map(day => activeInvoices().filter(invoice => dateKey(new Date(invoice.createdAt)) === day).reduce((sum, invoice) => sum + invoice.total, 0));
  const max = Math.max(100, ...values);
  const points = values.map((value, i) => {
    const x = 43 + (i * 560 / Math.max(1, days - 1));
    const y = 165 - (value / max) * 130;
    return `${x},${y}`;
  });
  const path = points.join(' ');
  const area = `43,165 ${path} ${43 + ((days - 1) * 560 / Math.max(1, days - 1))},165`;
  const labels = dates.map(day => `<span>${new Date(`${day}T00:00:00`).getDate()}/${new Date(`${day}T00:00:00`).getMonth() + 1}</span>`).join('');
  const lines = [35, 75, 115, 155].map(y => `<line class="chart-gridline" x1="38" y1="${y}" x2="610" y2="${y}"></line>`).join('');
  const dots = points.map(point => {
    const [x, y] = point.split(',');
    return `<circle class="chart-dot" cx="${x}" cy="${y}" r="3.5"></circle>`;
  }).join('');
  return `<div class="chart-area"><svg viewBox="0 0 620 180" role="img" aria-label="ក្រាហ្វលក់ប្រចាំថ្ងៃ"><defs><linearGradient id="salesGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#4971f0" stop-opacity=".2"/><stop offset="100%" stop-color="#4971f0" stop-opacity="0"/></linearGradient></defs>${lines}<polygon class="chart-fill" points="${area}"></polygon><polyline class="chart-line" points="${path}"></polyline>${dots}</svg></div><div class="chart-labels">${labels}</div>`;
}
function renderDashboard() {
  const today = dateKey();
  const todayInvoices = activeInvoices().filter(invoice => dateKey(new Date(invoice.createdAt)) === today);
  const todaySales = todayInvoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const monthSales = activeInvoices().filter(invoice => {
    const date = new Date(invoice.createdAt), now = new Date();
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }).reduce((sum, invoice) => sum + invoice.total, 0);
  const monthInvoices = activeInvoices().filter(invoice => {
    const date = new Date(invoice.createdAt), now = new Date();
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  });
  const monthCosts = monthInvoices.reduce((sum, invoice) => sum + invoice.items.reduce((cost, item) => cost + item.cost * item.qty, 0), 0);
  const monthExpenses = (state.ledger || []).filter(entry => entry.type === 'expense' && new Date(entry.date).getMonth() === new Date().getMonth() && new Date(entry.date).getFullYear() === new Date().getFullYear()).reduce((sum, entry) => sum + Number(entry.usdAmount || 0), 0);
  const netProfit = monthSales - monthCosts - monthExpenses;
  const receivables = activeInvoices().reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const stockCount = state.products.reduce((sum, product) => sum + product.stock, 0);
  const lowProducts = state.products.filter(product => product.stock <= product.lowStock);
  const topProducts = state.products.map(product => ({
    ...product, sold: activeInvoices().reduce((sum, invoice) => sum + invoice.items.filter(item => item.productId === product.id).reduce((n, item) => n + item.qty, 0), 0)
  })).sort((a, b) => b.sold - a.sold).slice(0, 4);
  const actions = `<button class="btn" data-action="dashboard-export">↓ ទាញយករបាយការណ៍</button><button class="btn btn-primary" data-navigate="sales"><span class="btn-icon">＋</span> លក់ថ្មី</button>`;
  root.innerHTML = `${pageHeading('ផ្ទាំងគ្រប់គ្រង', `សូមស្វាគមន៍ ${escapeHtml(currentUser()?.name || '')}! នេះជាទិដ្ឋភាពសង្ខេបនៃហាងរបស់អ្នក។`, actions)}
    <div class="stats-grid">
      ${statCard('ការលក់ថ្ងៃនេះ', money(todaySales), '↗', '', `<span class="trend">↑ ${todayInvoices.length}</span> វិក្កយបត្រថ្ងៃនេះ`)}
      ${statCard('ការលក់ខែនេះ', money(monthSales), '▤', 'green', `<span class="trend">●</span> ចាប់ពីដើមខែ`)}
      ${statCard('ចំណេញសុទ្ធខែនេះ', money(netProfit), '↗', netProfit < 0 ? 'red' : 'green', 'ក្រោយថ្លៃដើម និងចំណាយប្រតិបត្តិការ')}
      ${statCard('ទឹកប្រាក់ត្រូវទារ', money(receivables), '＄', 'orange', 'ឥណទាន និងបង់រំលស់')}
      ${statCard('ទំនិញលក់ចេញថ្ងៃនេះ', todayInvoices.reduce((sum, invoice) => sum + invoice.items.reduce((count, item) => count + item.qty, 0), 0), '▣', '', 'ចំនួនគ្រឿង')}
      ${statCard('ទំនិញក្នុងស្តុក', stockCount.toLocaleString(), '▣', 'orange', `${state.products.length} ប្រភេទទំនិញ`)}
      ${statCard('ជិតអស់ពីស្តុក', lowProducts.length.toString().padStart(2, '0'), '⚠', 'red', lowProducts.length ? 'ទាមទារបញ្ជាទិញបន្ថែម' : 'ស្តុកទំនិញគ្រប់គ្រាន់')}
    </div>
    ${lowProducts.length ? `<div class="inventory-alert"><span>⚠</span><span><b>ការជូនដំណឹងស្តុក៖</b> ${lowProducts.map(item => `${escapeHtml(item.name)} (${item.stock})`).join(' · ')}</span><button class="action-link" data-navigate="inventory">ពិនិត្យស្តុក →</button></div>` : ''}
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-heading"><div><h2>ទិដ្ឋភាពការលក់</h2><small>សង្ខេបការលក់ ៧ ថ្ងៃចុងក្រោយ</small></div><span class="legend"><i></i> ការលក់</span></div>${chartSvg()}</section>
      <section class="panel"><div class="panel-heading"><div><h2>ទំនិញលក់ដាច់</h2><small>តាមចំនួនដែលបានលក់</small></div><button class="action-link" data-navigate="reports">មើលទាំងអស់ →</button></div>
        <div class="product-list">${topProducts.map(product => `<div class="product-row"><span class="product-thumb ${product.category === 'គ្រឿងបន្លាស់' ? 'accessory' : ''}">${product.icon}</span><span class="product-info"><b>${escapeHtml(product.name)}</b><small>${escapeHtml(product.sku)}</small></span><span class="product-price">${money(product.price)}<small>លក់បាន ${product.sold} គ្រឿង</small></span></div>`).join('')}</div>
      </section>
    </div>
    <section class="table-card"><div class="table-toolbar"><h2>វិក្កយបត្រថ្មីៗ</h2><div class="toolbar-right"><button class="action-link" data-navigate="invoices">មើលវិក្កយបត្រទាំងអស់ →</button></div></div>
      <div class="table-wrap"><table><thead><tr><th>លេខវិក្កយបត្រ</th><th>អតិថិជន</th><th>កាលបរិច្ឆេទ</th><th>ទូទាត់តាម</th><th>សរុប</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead><tbody>${invoicesTableRows(recentInvoices())}</tbody></table></div></section>`;
}
function renderInventory() {
  const products = state.products.filter(product => `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(inventoryFilter.toLowerCase()) && (inventoryStatus !== 'low' || product.stock <= product.lowStock));
  const lowCount = state.products.filter(product => product.stock <= product.lowStock).length;
  root.innerHTML = `${pageHeading('ស្តុកទំនិញ', 'គ្រប់គ្រងផលិតផល ចំនួនស្តុក និងកំណត់ត្រានាំចូល។', `<button class="btn" data-action="stock-log">◷ ប្រវត្តិនាំចូល</button>${isAdmin() ? '<button class="btn btn-primary" data-action="add-product"><span class="btn-icon">＋</span> បន្ថែមទំនិញ</button>' : ''}`)}
    ${lowCount ? `<div class="inventory-alert"><span>⚠</span><span>មាន <b>${lowCount} មុខទំនិញ</b> ដែលស្តុកដល់កម្រិតជូនដំណឹង។</span></div>` : ''}
    <div class="stats-grid">${statCard('ប្រភេទទំនិញ', state.products.length, '▤', '', 'ផលិតផលសរុប')}${statCard('ចំនួនសរុប', state.products.reduce((sum, item) => sum + item.stock, 0), '▣', 'green', 'គ្រឿងក្នុងស្តុក')}${statCard('ជិតអស់', lowCount, '⚠', 'orange', 'ត្រូវតាមដាន')}${statCard('តម្លៃដើមស្តុក', money(state.products.reduce((sum, item) => sum + item.stock * item.cost, 0)), '＄', '', 'គណនាតាមថ្លៃដើម')}</div>
    <section class="table-card"><div class="table-toolbar"><h2>បញ្ជីទំនិញ <span class="nav-badge">${products.length}</span></h2><div class="toolbar-right"><label class="search-box">⌕ <input id="inventory-search" value="${escapeHtml(inventoryFilter)}" placeholder="ស្វែងរកឈ្មោះ ឬ SKU..."></label><select class="inline-select" id="inventory-filter"><option value="all" ${inventoryStatus === 'all' ? 'selected' : ''}>ស្ថានភាពទាំងអស់</option><option value="low" ${inventoryStatus === 'low' ? 'selected' : ''}>ស្តុកជិតអស់</option></select></div></div>
      <div class="table-wrap"><table><thead><tr><th>ផលិតផល</th><th>SKU</th><th>ប្រភេទ</th><th>ថ្លៃដើម</th><th>តម្លៃលក់</th><th>ស្តុក</th><th>IMEI In Stock</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead><tbody>${products.length ? products.map(product => `<tr><td class="cell-primary"><b>${product.icon} ${escapeHtml(product.name)}</b><small>អប្បបរមា ${product.lowStock} គ្រឿង · warranty ${product.warrantyMonths || 0}m</small></td><td>${escapeHtml(product.sku)}</td><td>${escapeHtml(product.category)}</td><td>${money(product.cost)}</td><td><b>${money(product.price)}</b></td><td><b>${product.stock}</b> គ្រឿង</td><td>${(product.imeis || []).length ? (product.imeis || []).map(escapeHtml).join('<br>') : '—'}</td><td>${product.stock <= product.lowStock ? '<span class="pill danger">ជិតអស់</span>' : '<span class="pill">មានស្តុក</span>'}</td><td><div class="row-actions"><button class="action-link" data-action="edit-product" data-id="${product.id}">កែ / Edit</button><button class="action-link" data-action="stock-in" data-id="${product.id}">＋ នាំចូល</button>${isAdmin() ? `<button class="action-link danger-link" data-action="delete-product" data-id="${product.id}">លុប</button>` : ''}</div></td></tr>`).join('') : '<tr><td colspan="9" class="table-empty">រកមិនឃើញទំនិញទេ</td></tr>'}</tbody></table></div>
      <div class="pagination"><span>បង្ហាញ ${products.length} ក្នុងចំណោម ${state.products.length} មុខទំនិញ</span><span>កំណត់ត្រាស្តុកត្រូវបានរក្សាទុកក្នុងឧបករណ៍នេះ</span></div></section>`;
}
function renderSales() {
  const categories = ['ទាំងអស់', 'ទូរស័ព្ទ', 'គ្រឿងបន្លាស់'];
  const products = state.products.filter(product => (state.activeCategory === 'ទាំងអស់' || product.category === state.activeCategory) && `${product.name} ${product.sku}`.toLowerCase().includes(window.saleSearch || ''));
  const subtotal = state.cart.reduce((sum, line) => sum + line.qty * line.price, 0);
  const discount = Math.min(subtotal, Math.max(0, Number(window.saleDiscount || 0)));
  const total = subtotal - discount;
  const selectedCustomer = window.saleCustomer || '';
  const downPayment = window.saleDownPayment === null ? Math.round(total * .3 * 100) / 100 : window.saleDownPayment;
  root.innerHTML = `${pageHeading('លក់ទំនិញ', 'ជ្រើសរើសផលិតផល ដើម្បីបន្ថែមទៅក្នុងវិក្កយបត្រថ្មី។', `<span class="pill">● ប្រព័ន្ធដំណើរការធម្មតា</span>`)}
    <div class="sales-layout"><section class="sales-catalog">
      <div class="sales-searchbar"><label class="search-box">⌕ <input id="sale-search" value="${escapeHtml(window.saleSearch || '')}" placeholder="ស្វែងរកឈ្មោះទំនិញ ឬស្កេនបាកូដ..."></label><button class="btn" data-action="scan">▦ ស្កេន</button></div>
      <div class="category-tabs">${categories.map(category => `<button class="category-tab ${state.activeCategory === category ? 'active' : ''}" data-category="${category}">${category}</button>`).join('')}</div>
      <div class="catalog-grid">${products.map(product => `<button class="catalog-item" data-action="add-cart" data-id="${product.id}" ${product.stock <= 0 ? 'disabled' : ''}><div class="catalog-image ${product.category === 'គ្រឿងបន្លាស់' ? 'accessory' : ''}">${product.icon}</div><b>${escapeHtml(product.name)}</b><small>${escapeHtml(product.sku)} · ${product.stock} ក្នុងស្តុក</small><div class="catalog-price"><strong>${money(product.price)}</strong><span>${product.stock ? '＋ បន្ថែម' : 'អស់ស្តុក'}</span></div></button>`).join('') || '<div class="table-empty">មិនមានផលិតផលត្រូវនឹងការស្វែងរកទេ</div>'}</div>
    </section>
    <section class="panel cart-panel"><div class="cart-header"><h2>វិក្កយបត្រថ្មី</h2><span class="cart-count">${state.cart.reduce((sum, line) => sum + line.qty, 0)} មុខ</span></div>
      <div class="cart-customer"><select id="sale-customer" class="inline-select"><option value="">អតិថិជនទូទៅ</option>${state.customers.map(customer => `<option value="${customer.id}" ${selectedCustomer === customer.id ? 'selected' : ''}>${escapeHtml(customer.name)} · ${escapeHtml(customer.phone)}</option>`).join('')}</select><button class="btn btn-sm" data-action="quick-customer">＋</button></div>
      <div class="cart-lines">${state.cart.length ? state.cart.map(line => `<div class="cart-line"><span class="cart-line-info"><b>${escapeHtml(line.name)}</b><small>${money(line.price)} / គ្រឿង</small></span><span class="qty-control"><button data-action="qty-minus" data-id="${line.productId}">−</button><span>${line.qty}</span><button data-action="qty-plus" data-id="${line.productId}">+</button></span><span class="cart-line-total">${money(line.qty * line.price)}</span><button class="cart-remove" data-action="remove-cart" data-id="${line.productId}">×</button></div>`).join('') : '<div class="cart-empty">🛒<br>មិនទាន់មានទំនិញក្នុងវិក្កយបត្រ</div>'}</div>
      <div class="cart-summary"><div class="summary-row"><span>សរុបរង</span><b>${money(subtotal)}</b></div><div class="discount-input"><label for="sale-discount">បញ្ចុះតម្លៃ</label><input id="sale-discount" type="number" min="0" max="${subtotal}" step="0.01" value="${discount || ''}" placeholder="0.00"><span>${escapeHtml(state.settings.currency || 'USD')}</span></div><div class="summary-row total"><span>សរុបត្រូវបង់</span><b>${money(total)}</b></div>
        <select id="payment-method" class="inline-select payment-select"><option value="cash" ${window.salePaymentMethod === 'cash' ? 'selected' : ''}>💵 សាច់ប្រាក់</option><option value="aba" ${window.salePaymentMethod === 'aba' ? 'selected' : ''}>🏦 ABA Pay</option><option value="acleda" ${window.salePaymentMethod === 'acleda' ? 'selected' : ''}>🏦 ACLEDA</option><option value="wing" ${window.salePaymentMethod === 'wing' ? 'selected' : ''}>📲 Wing</option><option value="card" ${window.salePaymentMethod === 'card' ? 'selected' : ''}>💳 កាតធនាគារ</option></select>
        <label class="check-row"><input id="installment-toggle" type="checkbox" ${window.saleInstallment ? 'checked' : ''}> លក់បង់រំលស់ / Installment</label>
        <label class="check-row"><input id="credit-toggle" type="checkbox" ${window.saleCredit ? 'checked' : ''}> លក់ជំពាក់ / Credit (0% interest)</label>
        <div id="installment-fields" class="installment-fields" style="display:${window.saleInstallment ? 'grid' : 'none'}"><div class="form-field"><label>ប្រាក់កក់ USD / Down payment</label><input id="down-payment" type="number" min="0" max="${total}" value="${downPayment}" step=".01"></div><div class="form-field"><label>ប្រភេទការប្រាក់ / Interest basis</label><select id="installment-rate-type" class="inline-select"><option value="annual" ${window.saleRateType !== 'monthly' ? 'selected' : ''}>ប្រចាំឆ្នាំ / APR</option><option value="monthly" ${window.saleRateType === 'monthly' ? 'selected' : ''}>ប្រចាំខែ / Monthly</option></select></div><div class="form-field"><label>អត្រាការប្រាក់ (%)</label><input id="installment-rate" type="number" min="0" max="100" step=".1" value="${window.saleRate || 12}"></div><div class="form-field"><label>រយៈពេល / Term</label><select id="installment-months" class="inline-select"><option value="3" ${window.saleMonths === '3' ? 'selected' : ''}>៣ ខែ</option><option value="6" ${window.saleMonths === '6' ? 'selected' : ''}>៦ ខែ</option><option value="9" ${window.saleMonths === '9' ? 'selected' : ''}>៩ ខែ</option><option value="12" ${window.saleMonths === '12' ? 'selected' : ''}>១២ ខែ</option><option value="18" ${window.saleMonths === '18' ? 'selected' : ''}>១៨ ខែ</option><option value="24" ${window.saleMonths === '24' ? 'selected' : ''}>២៤ ខែ</option></select></div><div class="form-field"><label>ថ្លៃសេវា USD / Service fee</label><input id="service-fee" type="number" min="0" step=".01" value="${window.saleServiceFee || 0}"></div><div class="form-field"><label>ថ្លៃរដ្ឋបាល USD / Admin fee</label><input id="admin-fee" type="number" min="0" step=".01" value="${window.saleAdminFee || 0}"></div></div>
        <div id="credit-fields" class="installment-fields" style="display:${window.saleCredit ? 'grid' : 'none'}"><div class="form-field"><label>ប្រាក់កក់ USD</label><input id="credit-down-payment" type="number" min="0" max="${total}" value="${window.creditDownPayment || 0}" step=".01"></div><div class="form-field"><label>ថ្ងៃកំណត់សង</label><input id="credit-due-date" type="date" value="${window.creditDueDate || dateKey(new Date(Date.now()+14*86400000))}"></div></div>
        <div id="sale-identity-fields" class="installment-fields" style="display:${window.saleInstallment || window.saleCredit ? 'grid' : 'none'}"><div class="form-field"><label>អត្តសញ្ញាណប័ណ្ណ / National ID</label><input id="sale-national-id" value="${escapeHtml(window.saleNationalId || '')}"></div><div class="form-field"><label>IMEI / Serial in stock</label><input id="sale-imei" list="sale-imei-options" value="${escapeHtml(window.saleIMEI || '')}" autocomplete="off"><datalist id="sale-imei-options">${state.cart.flatMap(line => state.products.find(product => product.id === line.productId)?.imeis || []).map(serial => `<option value="${escapeHtml(serial)}"></option>`).join('')}</datalist></div><div class="form-field"><label>អ្នកធានា / Guarantor</label><input id="sale-guarantor-name" value="${escapeHtml(window.saleGuarantorName || '')}"></div><div class="form-field"><label>ទូរស័ព្ទអ្នកធានា / Guarantor phone</label><input id="sale-guarantor-phone" type="tel" value="${escapeHtml(window.saleGuarantorPhone || '')}"></div></div>
        <button class="btn btn-primary checkout-btn" data-action="checkout" ${state.cart.length ? '' : 'disabled'}>បញ្ចប់ការលក់ <span>→</span></button>
      </div>
    </section></div>`;
  const toggle = document.getElementById('installment-toggle');
  toggle.addEventListener('change', () => {
    window.saleInstallment = toggle.checked;
    if (toggle.checked) { window.saleCredit = false; document.getElementById('credit-toggle').checked = false; document.getElementById('credit-fields').style.display = 'none'; }
    document.getElementById('installment-fields').style.display = toggle.checked ? 'grid' : 'none';
    document.getElementById('sale-identity-fields').style.display = toggle.checked || window.saleCredit ? 'grid' : 'none';
    saveSaleDraft();
  });
  document.getElementById('credit-toggle').addEventListener('change', event => {
    window.saleCredit = event.target.checked;
    if (event.target.checked) { window.saleInstallment = false; document.getElementById('installment-toggle').checked = false; document.getElementById('installment-fields').style.display = 'none'; }
    document.getElementById('credit-fields').style.display = event.target.checked ? 'grid' : 'none';
    document.getElementById('sale-identity-fields').style.display = event.target.checked || window.saleInstallment ? 'grid' : 'none';
    saveSaleDraft();
  });
  root.querySelectorAll('#sale-customer,#sale-discount,#payment-method,#down-payment,#installment-rate-type,#installment-rate,#installment-months,#service-fee,#admin-fee,#credit-down-payment,#credit-due-date,#sale-national-id,#sale-imei,#sale-guarantor-name,#sale-guarantor-phone').forEach(input => {
    input.addEventListener('input', saveSaleDraft);
    input.addEventListener('change', saveSaleDraft);
  });
}
function renderInvoices() {
  const filtered = state.invoices.filter(invoice => `${invoice.id} ${invoice.customerName || ''} ${invoice.paymentLabel || ''}`.toLowerCase().includes(invoiceFilter.toLowerCase()) && (invoiceStatus === 'all' || invoice.status === invoiceStatus)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  root.innerHTML = `${pageHeading('វិក្កយបត្រ', 'ស្វែងរកប្រតិបត្តិការលក់ និងគ្រប់គ្រងវិក្កយបត្ររបស់អ្នក។', `<button class="btn" data-action="export-invoices">↓ នាំចេញ CSV</button><button class="btn btn-primary" data-navigate="sales">＋ បង្កើតវិក្កយបត្រ</button>`)}
    <section class="table-card"><div class="table-toolbar"><h2>ប្រតិបត្តិការទាំងអស់ <span class="nav-badge">${filtered.length}</span></h2><div class="toolbar-right"><label class="search-box">⌕ <input id="invoice-search" value="${escapeHtml(invoiceFilter)}" placeholder="ស្វែងរកលេខ ឬអតិថិជន..."></label><select id="invoice-status-filter" class="inline-select"><option value="all" ${invoiceStatus === 'all' ? 'selected' : ''}>ស្ថានភាពទាំងអស់</option><option value="paid" ${invoiceStatus === 'paid' ? 'selected' : ''}>បានបង់</option><option value="partial" ${invoiceStatus === 'partial' ? 'selected' : ''}>បង់ខ្លះ</option><option value="pending" ${invoiceStatus === 'pending' ? 'selected' : ''}>មិនទាន់បង់</option><option value="voided" ${invoiceStatus === 'voided' ? 'selected' : ''}>បានបោះបង់</option></select></div></div>
    <div class="table-wrap"><table><thead><tr><th>លេខវិក្កយបត្រ</th><th>អតិថិជន</th><th>កាលបរិច្ឆេទ</th><th>ទូទាត់តាម</th><th>សរុប</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead><tbody>${invoicesTableRows(filtered)}</tbody></table></div><div class="pagination"><span>បង្ហាញ ${filtered.length} វិក្កយបត្រ</span><span>ទិន្នន័យទាំងអស់ត្រូវបានរក្សាទុកក្នុង browser នេះ</span></div></section>`;
}
function renderCustomers() {
  const customers = state.customers.filter(customer => `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(customerFilter.toLowerCase()));
  root.innerHTML = `${pageHeading('អតិថិជន', 'រក្សាទុកព័ត៌មាន និងប្រវត្តិការទិញរបស់អតិថិជន។', `<button class="btn btn-primary" data-action="add-customer"><span class="btn-icon">＋</span> បន្ថែមអតិថិជន</button>`)}
    <div class="stats-grid">${statCard('អតិថិជនសរុប', state.customers.length, '♙', '', 'បានចុះឈ្មោះ')}${statCard('ពិន្ទុស្មោះត្រង់', state.customers.reduce((sum, customer) => sum + customer.points, 0), '✦', 'orange', 'ពិន្ទុដែលបានប្រមូល')}${statCard('អតិថិជនមានប្រវត្តិទិញ', state.customers.filter(customer => state.invoices.some(invoice => invoice.customerId === customer.id)).length, '↗', 'green', 'មានវិក្កយបត្រក្នុងប្រព័ន្ធ')}${statCard('វិក្កយបត្រសរុប', state.invoices.length, '▧', '', 'ការទិញទាំងអស់')}</div>
    <section class="table-card"><div class="table-toolbar"><h2>បញ្ជីអតិថិជន</h2><div class="toolbar-right"><label class="search-box">⌕ <input id="customer-search" value="${escapeHtml(customerFilter)}" placeholder="ស្វែងរកឈ្មោះ ឬលេខទូរស័ព្ទ..."></label></div></div>
    <div class="table-wrap"><table><thead><tr><th>អតិថិជន</th><th>លេខទូរស័ព្ទ</th><th>អ៊ីមែល</th><th>ចំនួនទិញ</th><th>ទឹកប្រាក់ទិញ</th><th>ពិន្ទុស្មោះត្រង់</th><th>សកម្មភាព</th></tr></thead><tbody>${customers.length ? customers.map(customer => {
      const purchases = activeInvoices().filter(invoice => invoice.customerId === customer.id);
      return `<tr><td class="cell-primary"><b>♙ ${escapeHtml(customer.name)}</b><small>សមាជិកតាំងពី ${displayDate(customer.joined)}</small></td><td>${escapeHtml(customer.phone)}</td><td>${escapeHtml(customer.email || '—')}</td><td>${purchases.length} ដង</td><td><b>${money(purchases.reduce((sum, invoice) => sum + invoice.total, 0))}</b></td><td><span class="pill warning">✦ ${customer.points}</span></td><td><button class="action-link" data-action="customer-history" data-id="${customer.id}">ប្រវត្តិទិញ</button></td></tr>`;
    }).join('') : '<tr><td colspan="7" class="table-empty">មិនទាន់មានអតិថិជន</td></tr>'}</tbody></table></div></section>${renderWarranty()}`;
}
function allScheduleRows() {
  return activeInvoices().filter(invoice => invoice.saleType === 'installment').flatMap(invoice => (invoice.schedule || []).map((entry, index) => ({ ...entry, invoice, installmentIndex: index }))).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
function renderInstallments() {
  const rows = allScheduleRows();
  const outstanding = rows.filter(row => row.status !== 'paid');
  const overdue = outstanding.filter(row => row.dueDate < dateKey());
  const dueToday = outstanding.filter(row => row.dueDate === dateKey());
  root.innerHTML = `${pageHeading('បង់រំលស់ និងបំណុល', 'តាមដានកាលបរិច្ឆេទបង់ប្រាក់ ការបង់រំលស់ និងសមតុល្យនៅសល់។', `<button class="btn" data-action="installment-reminders">◷ បញ្ជីរំលឹក</button>`)}
    <div class="stats-grid">${statCard('សមតុល្យជំពាក់', money(activeInvoices().reduce((sum, invoice) => sum + invoiceBalance(invoice), 0)), '＄', 'orange', 'សមតុល្យអតិថិជនទាំងអស់')}${statCard('ហួសកំណត់', overdue.length, '⚠', 'red', 'តារាងបង់ប្រាក់')}${statCard('ត្រូវបង់ថ្ងៃនេះ', dueToday.length, '◷', 'orange', 'កាលវិភាគថ្ងៃនេះ')}${statCard('កិច្ចសន្យាបង់រំលស់', activeInvoices().filter(invoice => invoice.schedule?.length).length, '▧', 'green', 'វិក្កយបត្រដែលមានរំលស់')}</div>
    ${overdue.length ? `<div class="reminder-note">⚠️ មាន ${overdue.length} ការបង់ប្រាក់ហួសកំណត់។ សូមទាក់ទងអតិថិជនតាមលេខទូរស័ព្ទដែលបានចុះឈ្មោះ។</div>` : ''}
    <section class="table-card"><div class="table-toolbar"><h2>កាលវិភាគបង់ប្រាក់</h2><span class="pill warning">${outstanding.length} ការបង់នៅសល់</span></div>
    <div class="table-wrap"><table><thead><tr><th>កាលបរិច្ឆេទ</th><th>វិក្កយបត្រ</th><th>អតិថិជន</th><th>លើកទី</th><th>ចំនួនត្រូវបង់</th><th>បានបង់</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead><tbody>${rows.length ? rows.map(row => {
      const dueStatus = row.status !== 'paid' && row.dueDate < dateKey() ? 'overdue' : row.status;
      return `<tr><td>${displayDate(`${row.dueDate}T00:00:00`)}</td><td><b>${row.invoice.id}</b></td><td>${escapeHtml(row.invoice.customerName || 'អតិថិជនទូទៅ')}</td><td>${row.installmentIndex + 1} / ${row.invoice.schedule.length}</td><td><b>${money(row.amount)}</b></td><td>${money(row.paid || 0)}</td><td>${statusPill(dueStatus)}</td><td>${row.status !== 'paid' ? `<button class="action-link" data-action="record-payment" data-id="${row.invoice.id}" data-index="${row.installmentIndex}">＋ កត់ត្រាបង់</button>` : '<span class="muted">—</span>'}</td></tr>`;
    }).join('') : '<tr><td colspan="8" class="table-empty">មិនទាន់មានកិច្ចសន្យាបង់រំលស់</td></tr>'}</tbody></table></div></section>`;
}
function invoiceBalance(invoice) { return Math.max(0, Number(invoice.totalDue ?? invoice.total ?? 0) - Number(invoice.amountPaid || 0)); }
function renderCredit() {
  const credits = activeInvoices().filter(invoice => invoice.saleType === 'credit');
  const outstanding = credits.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const overdue = credits.filter(invoice => invoiceBalance(invoice) > .009 && invoice.dueDate && invoice.dueDate < dateKey());
  root.innerHTML = `${pageHeading('លក់ជំពាក់ / Credit Sales', 'តាមដានបំណុលគ្មានការប្រាក់ និងការសងជាដំណាក់កាល។', '<button class="btn btn-primary" data-navigate="sales">＋ បង្កើតការលក់ជំពាក់</button>')}
    <div class="stats-grid">${statCard('បំណុលនៅសល់ / Outstanding', money(outstanding), '＄', 'orange', `${credits.length} accounts`)}${statCard('ហួសកំណត់ / Overdue', overdue.length, '⚠', 'red', 'ត្រូវតាមដាន')}</div>
    ${overdue.length ? `<div class="reminder-note">⚠️ មាន ${overdue.length} បំណុលហួសកំណត់ / overdue accounts.</div>` : ''}
    <section class="table-card"><div class="table-toolbar"><h2>បញ្ជីលក់ជំពាក់ / Credit Ledger</h2></div><div class="table-wrap"><table><thead><tr><th>វិក្កយបត្រ</th><th>អតិថិជន</th><th>ទូរស័ព្ទ</th><th>កំណត់សង</th><th>សរុប</th><th>បានបង់</th><th>នៅសល់</th><th>សកម្មភាព</th></tr></thead><tbody>${credits.length ? credits.map(invoice => `<tr><td>${escapeHtml(invoice.id)}</td><td>${escapeHtml(invoice.customerName)}</td><td>${escapeHtml(invoice.customerPhone || '—')}</td><td class="${invoiceBalance(invoice) > .009 && invoice.dueDate < dateKey() ? 'negative' : ''}">${displayDate(invoice.dueDate)}</td><td>${money(invoice.total)}</td><td>${money(invoice.amountPaid)}</td><td><b>${money(invoiceBalance(invoice))}</b></td><td><button class="action-link" data-action="credit-payment" data-id="${invoice.id}" ${invoiceBalance(invoice) <= .009 ? 'disabled' : ''}>＋ សងប្រាក់</button></td></tr>`).join('') : '<tr><td colspan="8" class="table-empty">មិនទាន់មានការលក់ជំពាក់ / No credit accounts</td></tr>'}</tbody></table></div></section>`;
}
function renderFinance() {
  const entries = [...(state.ledger || [])].sort((a, b) => b.date.localeCompare(a.date));
  const income = entries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + Number(entry.usdAmount || 0), 0);
  const expense = entries.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + Number(entry.usdAmount || 0), 0);
  const salesCash = activeInvoices().reduce((sum, invoice) => sum + Number(invoice.amountPaid || 0), 0);
  root.innerHTML = `${pageHeading('ចំណូល-ចំណាយ / Finance', 'ចុះបញ្ជីចំណូលក្រៅការលក់ និងចំណាយប្រតិបត្តិការ។', '')}
    <div class="stats-grid">${statCard('ចំណូលផ្សេង / Other Income', money(income), '↗', 'green', 'ledger total')}${statCard('ចំណាយ / Expenses', money(expense), '↘', 'red', 'ledger total')}${statCard('លំហូរសាច់ប្រាក់សុទ្ធ / Net Cash Flow', money(salesCash + income - expense), '＄', '', 'ការលក់បានទទួល + ចំណូល − ចំណាយ')}</div>
    <section class="panel"><div class="panel-heading"><div><h2>កត់ត្រាប្រតិបត្តិការ / Record Transaction</h2><small>USD/KHR · Cash, Bank or KHQR</small></div></div>
      <form id="ledger-form" class="form-grid" style="padding:18px">
        <div class="form-field"><label>ប្រភេទ / Type</label><select name="type"><option value="expense">ចំណាយ / Expense</option><option value="income">ចំណូលផ្សេង / Other income</option></select></div>
        <div class="form-field"><label>ប្រភេទរង / Category</label><select name="category"><option>ទិញទំនិញចូលស្តុក / Inventory</option><option>ថ្លៃជួល / Rent</option><option>ទឹកភ្លើង-អ៊ីនធឺណិត / Utilities</option><option>ប្រាក់ខែ / Payroll</option><option>ជួសជុល / Repair</option><option>ចំណូលសេវា / Service income</option><option>ផ្សេងៗ / Other</option></select></div>
        <div class="form-field"><label>ចំនួន / Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
        <div class="form-field"><label>Currency</label><select name="currency"><option>USD</option><option>KHR</option></select></div>
        <div class="form-field"><label>កាលបរិច្ឆេទ / Date</label><input name="date" type="date" value="${dateKey()}" required></div>
        <div class="form-field"><label>គណនី / Account</label><select name="method"><option value="cash">Cash Drawer</option><option value="bank">Bank Transfer</option><option value="khqr">KHQR</option></select></div>
        <div class="form-field"><label>អ្នកផ្គត់ផ្គង់ / Supplier</label><input name="supplier"></div>
        <div class="form-field"><label>លេខយោង / Reference</label><input name="reference"></div>
        <div class="form-field full"><label>ពិពណ៌នា / Note</label><input name="description" required></div>
        <div class="form-field full"><button class="btn btn-primary" type="submit">រក្សាទុក / Save</button></div>
      </form>
    </section>
    <section class="table-card"><div class="table-toolbar"><h2>ចំណូល និងចំណាយ / Ledger</h2></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>ប្រភេទ</th><th>Category</th><th>Note / Supplier / Ref</th><th>Account</th><th>Amount</th><th></th></tr></thead><tbody>${entries.length ? entries.map(entry => `<tr><td>${displayDate(entry.date)}</td><td>${entry.type === 'income' ? 'ចំណូល / Income' : 'ចំណាយ / Expense'}</td><td>${escapeHtml(entry.category)}</td><td>${escapeHtml(entry.description)}<br>${escapeHtml(entry.supplier || '')} ${escapeHtml(entry.reference || '')}</td><td>${escapeHtml(entry.method)}</td><td>${entry.currency === 'KHR' ? '៛' + Number(entry.amount).toLocaleString() : money(entry.amount)}</td><td><button class="action-link" data-action="print-ledger" data-id="${entry.id}">ព្រីន</button></td></tr>`).join('') : '<tr><td colspan="7" class="table-empty">មិនទាន់មានប្រតិបត្តិការ / No transactions</td></tr>'}</tbody></table></div></section>
    <section class="panel"><div class="panel-heading"><div><h2>ផ្ទៀងផ្ទាត់ថតលុយ / Shift Reconciliation</h2><small>USD and KHR balances</small></div></div>
      <div class="form-grid" style="padding:18px"><div class="form-field"><label>Opening USD</label><input id="shift-opening-usd" type="number" min="0" step=".01" value="${state.currentShift?.openingUSD ?? ''}"></div><div class="form-field"><label>Opening KHR</label><input id="shift-opening-khr" type="number" min="0" step="1" value="${state.currentShift?.openingKHR ?? ''}"></div><div class="form-field"><label>Counted USD (close)</label><input id="shift-count-usd" type="number" min="0" step=".01"></div><div class="form-field"><label>Counted KHR (close)</label><input id="shift-count-khr" type="number" min="0" step="1"></div><div class="form-field full"><button class="btn ${state.currentShift ? '' : 'btn-primary'}" data-action="${state.currentShift ? 'shift-close' : 'shift-open'}">${state.currentShift ? 'បិទវេន / Close Shift' : 'បើកវេន / Open Shift'}</button></div></div>
      <div class="table-wrap"><table><thead><tr><th>Started</th><th>Opening USD/KHR</th><th>Counted USD/KHR</th><th>Variance USD/KHR</th></tr></thead><tbody>${(state.shifts || []).map(shift => `<tr><td>${displayDate(shift.startedAt,true)}</td><td>${money(shift.openingUSD)} / ៛${Number(shift.openingKHR).toLocaleString()}</td><td>${money(shift.countedUSD)} / ៛${Number(shift.countedKHR).toLocaleString()}</td><td>${money(shift.varianceUSD)} / ៛${Number(shift.varianceKHR).toLocaleString()}</td></tr>`).join('') || '<tr><td colspan="4" class="table-empty">មិនទាន់មានវេនបិទ</td></tr>'}</tbody></table></div>
    </section>`;
  const financeDraft = sessionStorage.getItem('vira-pos-finance-draft-v1');
  if (financeDraft) {
    try {
      const values = JSON.parse(financeDraft), form = document.getElementById('ledger-form');
      Object.entries(values).forEach(([name, value]) => { if (form.elements[name]) form.elements[name].value = value; });
    } catch (error) { console.error('Unable to restore the finance form draft.', error); }
  }
  const financeForm = document.getElementById('ledger-form');
  ['input', 'change'].forEach(type => financeForm.addEventListener(type, () => {
    const values = Object.fromEntries(new FormData(financeForm));
    try { sessionStorage.setItem('vira-pos-finance-draft-v1', JSON.stringify(values)); } catch (error) { console.error('Unable to save the finance form draft.', error); }
  }));
}
function renderWarranty() {
  const rows = activeInvoices().flatMap(invoice => invoice.items.map(item => {
    const product = state.products.find(entry => entry.id === item.productId);
    const months = Number(product?.warrantyMonths || 0);
    const sold = new Date(invoice.createdAt); const expiry = new Date(sold); expiry.setMonth(expiry.getMonth() + months);
    return `<tr><td>${escapeHtml(invoice.customerName)}</td><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.imei || '—')}</td><td>${displayDate(invoice.createdAt)}</td><td>${months ? displayDate(expiry) : '—'}</td><td>${months && expiry >= new Date() ? 'In Warranty' : 'Expired / None'}</td></tr>`;
  })).join('');
  return `<section class="table-card"><div class="table-toolbar"><h2>ការធានា / Warranty</h2></div><div class="table-wrap"><table><thead><tr><th>អតិថិជន</th><th>ទំនិញ</th><th>IMEI / Serial</th><th>ថ្ងៃលក់</th><th>ផុតកំណត់</th><th>ស្ថានភាព</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="table-empty">មិនទាន់មានការលក់</td></tr>'}</tbody></table></div></section>`;
}
function renderReports() {
  const now = new Date();
  const range = reportPeriod === 'day' ? invoice => dateKey(new Date(invoice.createdAt)) === dateKey() : reportPeriod === 'month' ? invoice => {
    const d = new Date(invoice.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  } : () => true;
  const invoices = activeInvoices().filter(range);
  const revenue = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const cost = invoices.reduce((sum, invoice) => sum + invoice.items.reduce((s, item) => s + item.cost * item.qty, 0), 0);
  const profit = revenue - cost;
  const ledgerEntries = (state.ledger || []).filter(entry => {
    const date = new Date(entry.date);
    if (reportPeriod === 'day') return dateKey(date) === dateKey();
    if (reportPeriod === 'month') return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    return true;
  });
  const otherIncome = ledgerEntries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + Number(entry.usdAmount || 0), 0);
  const expenses = ledgerEntries.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + Number(entry.usdAmount || 0), 0);
  const netProfit = profit + otherIncome - expenses;
  const salesCashReceived = activeInvoices().flatMap(invoice => invoice.paymentHistory || []).filter(payment => {
    const date = new Date(payment.date);
    if (reportPeriod === 'day') return dateKey(date) === dateKey();
    if (reportPeriod === 'month') return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    return true;
  }).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const netCashFlow = salesCashReceived + otherIncome - expenses;
  const top = state.products.map(product => ({ product, qty: invoices.reduce((sum, invoice) => sum + invoice.items.filter(item => item.productId === product.id).reduce((n, item) => n + item.qty, 0), 0) })).filter(row => row.qty).sort((a, b) => b.qty - a.qty).slice(0, 6);
  root.innerHTML = `${pageHeading('របាយការណ៍ និងវិភាគ', 'សង្ខេបការលក់ ចំណេញ និងទំនិញលក់ដាច់។', `<select class="inline-select" id="report-period"><option value="day" ${reportPeriod === 'day' ? 'selected' : ''}>ថ្ងៃនេះ</option><option value="month" ${reportPeriod === 'month' ? 'selected' : ''}>ខែនេះ</option><option value="all" ${reportPeriod === 'all' ? 'selected' : ''}>គ្រប់ពេល</option></select><button class="btn" data-action="export-report">↓ នាំចេញ CSV</button>`)}
    <section class="panel" style="margin-bottom:15px"><div class="panel-heading"><div><h2>សង្ខេបហិរញ្ញវត្ថុ</h2><small>តាមរយៈពេលដែលបានជ្រើសរើស</small></div><span class="pill">${invoices.length} វិក្កយបត្រ</span></div><div class="report-kpis"><div class="report-kpi"><small>ប្រាក់ចំណូលលក់</small><b>${money(revenue)}</b></div><div class="report-kpi"><small>ថ្លៃដើមទំនិញ</small><b>${money(cost)}</b></div><div class="report-kpi"><small>ចំណេញដុល</small><b>${money(profit)}</b></div><div class="report-kpi"><small>ចំណេញសុទ្ធ / P&amp;L</small><b style="color:var(--green)">${money(netProfit)}</b></div><div class="report-kpi"><small>Net Cash Flow</small><b>${money(netCashFlow)}</b></div></div></section>
    <div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h2>ការលក់ប្រចាំថ្ងៃ</h2><small>៧ ថ្ងៃចុងក្រោយ</small></div><span class="legend"><i></i> ចំណូល</span></div>${chartSvg()}</section>
    <section class="panel"><div class="panel-heading"><div><h2>ទំនិញលក់ដាច់ជាងគេ</h2><small>តាមរយៈពេលដែលបានជ្រើសរើស</small></div></div>${top.length ? `<div class="product-list">${top.map((row, i) => `<div class="product-row"><span class="product-thumb">${i + 1}</span><span class="product-info"><b>${escapeHtml(row.product.name)}</b><small>${escapeHtml(row.product.sku)}</small></span><span class="product-price">${row.qty} គ្រឿង<small>ចំណូល ${money(row.qty * row.product.price)}</small></span></div>`).join('')}</div>` : '<div class="chart-placeholder">មិនទាន់មានទិន្នន័យលក់</div>'}</section></div>
    <section class="table-card"><div class="table-toolbar"><h2>ការលក់ក្នុងរយៈពេលនេះ</h2></div><div class="table-wrap"><table><thead><tr><th>លេខវិក្កយបត្រ</th><th>អតិថិជន</th><th>កាលបរិច្ឆេទ</th><th>ចំនួនទំនិញ</th><th>ចំណូល</th><th>ថ្លៃដើម</th><th>ចំណេញ</th></tr></thead><tbody>${invoices.length ? invoices.map(invoice => {
      const itemCost = invoice.items.reduce((sum, item) => sum + item.cost * item.qty, 0);
      return `<tr><td><b>${invoice.id}</b></td><td>${escapeHtml(invoice.customerName || 'អតិថិជនទូទៅ')}</td><td>${displayDate(invoice.createdAt)}</td><td>${invoice.items.reduce((sum, item) => sum + item.qty, 0)}</td><td>${money(invoice.total)}</td><td>${money(itemCost)}</td><td><b>${money(invoice.total - itemCost)}</b></td></tr>`;
    }).join('') : '<tr><td class="table-empty" colspan="7">មិនទាន់មានទិន្នន័យក្នុងរយៈពេលនេះ</td></tr>'}</tbody></table></div></section>`;
}
function renderUsers() {
  root.innerHTML = `${pageHeading('អ្នកប្រើប្រាស់ និងសិទ្ធិ', 'គ្រប់គ្រងគណនីបុគ្គលិក និងសិទ្ធិចូលប្រើប្រព័ន្ធ។', `${isAdmin() ? '<button class="btn btn-primary" data-action="add-user">＋ បង្កើតគណនី</button>' : ''}`)}
    ${!isAdmin() ? '<div class="role-note">គណនីរបស់អ្នកមិនមានសិទ្ធិគ្រប់គ្រងគណនីអ្នកប្រើប្រាស់ទេ។</div>' : ''}
    <section class="panel" style="margin-bottom:15px"><div class="panel-heading"><div><h2>កម្រិតសិទ្ធិ</h2><small>ចូលប្រើតាមតួនាទី</small></div></div><div class="detail-grid"><div class="detail-box"><small>អ្នកគ្រប់គ្រង</small><b>គ្រប់គ្រងទិន្នន័យ និងការកំណត់ទាំងអស់</b></div><div class="detail-box"><small>អ្នកគ្រប់គ្រងស្តុក</small><b>លក់ មើលរបាយការណ៍ និងគ្រប់គ្រងស្តុក</b></div><div class="detail-box"><small>អ្នកលក់</small><b>លក់ និងមើលវិក្កយបត្រ/អតិថិជន</b></div></div></section>
    <section class="table-card"><div class="table-toolbar"><h2>គណនីបុគ្គលិក</h2><span class="pill">${state.users.length} គណនី</span></div><div class="table-wrap"><table><thead><tr><th>ឈ្មោះ</th><th>ឈ្មោះចូល</th><th>តួនាទី</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead><tbody>${state.users.map(user => `<tr><td><b>${escapeHtml(user.name)}</b></td><td>${escapeHtml(user.username)}</td><td>${roleName(user.role)}</td><td><span class="pill">សកម្ម</span></td><td>${isAdmin() && user.id !== state.currentUser ? `<button class="action-link danger-link" data-action="delete-user" data-id="${user.id}">លុបគណនី</button>` : user.id === state.currentUser ? '<span class="muted">កំពុងប្រើ</span>' : '—'}</td></tr>`).join('')}</tbody></table></div></section>
    <p class="form-hint" style="margin-top:12px">ការប្តូរអ្នកប្រើប្រាស់បច្ចុប្បន្នអាចធ្វើបានដោយចុចលើគណនីខាងឆ្វេងក្រោម។</p>`;
}
function renderSettings() {
  root.innerHTML = `${pageHeading('ការកំណត់ហាង', 'ព័ត៌មានហាង ទម្រង់បោះពុម្ព និងសុវត្ថិភាព។', '')}
    ${!isAdmin() ? '<div class="role-note">មានតែអ្នកគ្រប់គ្រងប៉ុណ្ណោះដែលអាចកែប្រែការកំណត់ហាងបាន។</div>' : ''}
    <section class="panel" style="max-width:760px;margin-bottom:15px"><div class="panel-heading"><div><h2>ព័ត៌មានហាង</h2><small>បង្ហាញលើវិក្កយបត្រដែលបានព្រីន</small></div></div><form id="settings-form" class="form-grid">
      <div class="form-field"><label>ឈ្មោះហាង</label><input name="shopName" required value="${escapeHtml(state.settings.shopName)}"></div><div class="form-field"><label>លេខទូរស័ព្ទ</label><input name="phone" value="${escapeHtml(state.settings.phone)}"></div><div class="form-field full"><label>អាសយដ្ឋាន</label><input name="address" value="${escapeHtml(state.settings.address)}"></div><div class="form-field"><label>រូបិយប័ណ្ណ</label><select name="currency"><option value="USD" ${state.settings.currency === 'USD' ? 'selected' : ''}>USD ($)</option><option value="KHR" ${state.settings.currency === 'KHR' ? 'selected' : ''}>KHR (៛)</option></select></div>
      <div class="form-field"><label>លេខកូដសម្ងាត់ Admin</label><input name="adminPin" type="password" minlength="4" value="${escapeHtml(state.settings.adminPin)}"><span class="form-hint">យ៉ាងតិច ៤ ខ្ទង់។ លេខកូដលំនាំដើម៖ 1234</span></div><div class="form-field full"><button class="btn btn-primary" type="submit" ${isAdmin() ? '' : 'disabled'}>រក្សាទុកការកំណត់</button></div>
    </form></section>
    <section class="panel" style="max-width:760px"><div class="panel-heading"><div><h2>ភាសា និងទម្រង់បង្ហាញ / Language and Theme</h2></div></div><div style="padding:18px"><label>Language display</label> <select id="settings-language" class="inline-select"><option value="dual" ${state.settings.language === 'dual' ? 'selected' : ''}>ខ្មែរ + English</option><option value="km" ${state.settings.language === 'km' ? 'selected' : ''}>ខ្មែរ</option><option value="en" ${state.settings.language === 'en' ? 'selected' : ''}>English</option></select> <button class="btn" data-action="users">អ្នកប្រើប្រាស់ និង RBAC / Users</button><div class="form-hint" style="margin-top:12px">Cloud database and cross-device real-time sync are not connected in this local demo.</div></div></section>
    <section class="panel" style="max-width:760px"><div class="panel-heading"><div><h2>ទម្រង់បោះពុម្ព</h2><small>អាចជ្រើសរើសទម្រង់មុនពេលបោះពុម្ពវិក្កយបត្រ ឬតារាងរំលស់</small></div></div><p class="form-hint">A4 · A5 · Thermal 58mm / 80mm. ការបោះពុម្ពប្រើមុខងារ Print របស់ browser និងការកំណត់ម៉ាស៊ីនព្រីនរបស់អ្នក។ QR verification is not configured.</p><button class="btn" data-action="print-sample">មើលវិក្កយបត្រគំរូ</button></section>
    <section class="panel" style="max-width:760px;margin-top:15px"><div class="panel-heading"><div><h2>ទិន្នន័យក្នុងឧបករណ៍</h2><small>ទិន្នន័យត្រូវបានរក្សាទុកនៅក្នុង browser បច្ចុប្បន្ន</small></div></div><p class="form-hint">សូមនាំចេញទិន្នន័យជាប្រចាំ ដើម្បីរក្សាទុកច្បាប់ចម្លងក្រៅ browser។</p><button class="btn" data-action="backup-data">↓ ទាញយកទិន្នន័យបម្រុង</button> <button class="btn" data-action="restore-data">↑ ស្តារទិន្នន័យពី JSON</button></section>`;
  const recentAudit = (state.audit || []).slice(0, 30);
  root.innerHTML += `<section class="table-card" style="margin-top:15px"><div class="table-toolbar"><h2>កំណត់ត្រាសវនកម្ម / Audit Log</h2><span class="pill">${recentAudit.length}</span></div><div class="table-wrap"><table><thead><tr><th>ពេលវេលា / Time</th><th>សកម្មភាព / Action</th><th>ព័ត៌មាន / Details</th><th>អ្នកប្រើ / User</th></tr></thead><tbody>${recentAudit.length ? recentAudit.map(entry => `<tr><td>${displayDate(entry.date, true)}</td><td>${escapeHtml(entry.action)}</td><td>${escapeHtml(entry.details)}</td><td>${escapeHtml(entry.user)}</td></tr>`).join('') : '<tr><td colspan="4" class="table-empty">មិនទាន់មានសកម្មភាព / No audit events yet</td></tr>'}</tbody></table></div></section>`;
}
function render() {
  updateSidebarBadges();
  const renderers = { dashboard: renderDashboard, sales: renderSales, inventory: renderInventory, invoices: renderInvoices, customers: renderCustomers, installments: renderInstallments, credit: renderCredit, finance: renderFinance, reports: renderReports, users: renderUsers, settings: renderSettings };
  (renderers[activeView] || renderDashboard)();
  updateLanguageButton();
}

function showModal(title, subtitle, body, footer, wide = false) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-header"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div><button class="modal-close" data-action="close-modal" aria-label="បិទ">×</button></div><div class="modal-body">${body}</div>${footer ? `<div class="modal-footer">${footer}</div>` : ''}</section></div>`;
}
function closeModal() {
  stopScanner();
  modalRoot.innerHTML = '';
}
function showProductForm(product = null) {
  const item = product || { id: '', name: '', sku: '', category: 'ទូរស័ព្ទ', cost: '', price: '', stock: 0, lowStock: 3, warrantyMonths: 12, imeis: [] };
  showModal(product ? 'កែផលិតផល / Edit Product' : 'បន្ថែមទំនិញថ្មី / Add Product', 'SKU, price, stock and IMEI information.', `<form id="product-form" class="form-grid">
    <input type="hidden" name="id" value="${escapeHtml(item.id)}">
    <div class="form-field full"><label>ឈ្មោះផលិតផល / Product *</label><input name="name" required value="${escapeHtml(item.name)}"></div>
    <div class="form-field"><label>លេខ SKU / Barcode *</label><input name="sku" required value="${escapeHtml(item.sku)}"></div>
    <div class="form-field"><label>ប្រភេទ / Category</label><select name="category"><option ${item.category === 'ទូរស័ព្ទ' ? 'selected' : ''}>ទូរស័ព្ទ</option><option ${item.category === 'គ្រឿងបន្លាស់' ? 'selected' : ''}>គ្រឿងបន្លាស់</option></select></div>
    <div class="form-field"><label>ថ្លៃដើម USD *</label><input name="cost" type="number" min="0" step=".01" value="${item.cost}" required></div>
    <div class="form-field"><label>តម្លៃលក់ USD *</label><input name="price" type="number" min="0" step=".01" value="${item.price}" required></div>
    <div class="form-field"><label>ស្តុក / Stock</label><input name="stock" type="number" min="0" step="1" value="${item.stock}" required></div>
    <div class="form-field"><label>Low stock alert</label><input name="lowStock" type="number" min="0" step="1" value="${item.lowStock}" required></div>
    <div class="form-field"><label>Warranty months</label><input name="warrantyMonths" type="number" min="0" step="1" value="${item.warrantyMonths || 0}"></div>
    <div class="form-field full"><label>IMEI / Serial in stock (one per line)</label><textarea name="imeis" rows="3">${(item.imeis || []).map(escapeHtml).join('\n')}</textarea><span class="form-hint">If IMEIs are entered, they must be unique and match stock quantity.</span></div>
  </form>`, '<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="product-form">រក្សាទុក / Save</button>', true);
}
function showCustomerForm(quick = false) {
  showModal('បន្ថែមអតិថិជន', 'ព័ត៌មានទំនាក់ទំនងសម្រាប់ប្រវត្តិការទិញ និងសេវាកម្មក្រោយការលក់។', `<form id="customer-form" class="form-grid">
    <div class="form-field"><label>ឈ្មោះអតិថិជន *</label><input name="name" required></div><div class="form-field"><label>លេខទូរស័ព្ទ *</label><input name="phone" required></div>
    <div class="form-field full"><label>អ៊ីមែល</label><input name="email" type="email" placeholder="example@email.com"></div></form>`,
    `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="customer-form">រក្សាទុក</button>`);
  modalRoot.querySelector('#customer-form').dataset.quick = quick ? 'true' : 'false';
}
function showStockIn(product) {
  showModal('កត់ត្រាការនាំចូល / Add stock', `បន្ថែមស្តុកសម្រាប់ ${escapeHtml(product.name)} (${escapeHtml(product.sku)})។`, `<form id="stock-form" class="form-grid" data-id="${escapeHtml(product.id)}"><div class="form-field"><label>ចំនួននាំចូល *</label><input name="qty" type="number" min="1" step="1" required></div><div class="form-field"><label>ថ្លៃដើម USD</label><input name="cost" type="number" min="0" step=".01" value="${product.cost}"></div><div class="form-field full"><label>Supplier / Note</label><input name="note"></div><div class="form-field full"><label>IMEI / Serial in this batch (one per line, optional)</label><textarea name="imeis" rows="3"></textarea></div></form>`, `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="stock-form">កត់ត្រានាំចូល</button>`);
  modalRoot.querySelector('#stock-form').dataset.id = product.id;
}
function showAddUser() {
  showModal('បង្កើតគណនីអ្នកប្រើប្រាស់', 'បន្ថែមគណនីបុគ្គលិកថ្មី និងកំណត់តួនាទី។', `<form id="user-form" class="form-grid"><div class="form-field"><label>ឈ្មោះ *</label><input name="name" required></div><div class="form-field"><label>ឈ្មោះចូល *</label><input name="username" required></div><div class="form-field full"><label>តួនាទី</label><select name="role"><option value="cashier">អ្នកលក់</option><option value="manager">អ្នកគ្រប់គ្រងស្តុក</option><option value="admin">អ្នកគ្រប់គ្រង</option></select><span class="form-hint">គំរូនេះប្រើការកំណត់សិទ្ធិក្នុង browser មិនមែនប្រព័ន្ធចូលប្រើមានសុវត្ថិភាពលើ server ទេ។</span></div></form>`, `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="user-form">បង្កើតគណនី</button>`);
}
function showAdminPin(onSuccess, message = 'បញ្ចូលលេខកូដសម្ងាត់ Admin ដើម្បីបន្ត។') {
  if (!isAdmin()) { showToast('មានតែ Admin ប៉ុណ្ណោះដែលអាចអនុវត្តសកម្មភាពនេះបាន។'); return; }
  showModal('ផ្ទៀងផ្ទាត់ Admin', message, `<form id="pin-form" class="form-grid"><div class="form-field full"><label>លេខកូដសម្ងាត់ Admin</label><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus><span class="form-hint">លេខកូដលំនាំដើមសម្រាប់សាកល្បងគឺ 1234។ អាចប្តូរនៅការកំណត់ហាង។</span></div></form>`, `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="pin-form">ផ្ទៀងផ្ទាត់</button>`);
  modalRoot.querySelector('#pin-form').onsubmit = event => {
    event.preventDefault();
    const pin = new FormData(event.currentTarget).get('pin');
    if (pin !== state.settings.adminPin) { showToast('លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ។'); return; }
    closeModal();
    onSuccess();
  };
}
function makeInvoiceId() {
  const date = new Date();
  const suffix = String(state.invoices.length + 1).padStart(4, '0');
  return `INV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}-${suffix}`;
}
function monthDate(baseDate, monthOffset) {
  const date = new Date(`${baseDate}T12:00:00`);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + monthOffset);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return dateKey(date);
}
function createInvoice() {
  const subtotal = state.cart.reduce((sum, line) => sum + line.qty * line.price, 0);
  if (!state.cart.length) return showToast('សូមជ្រើសរើសទំនិញជាមុនសិន។');
  const discount = Math.min(subtotal, Math.max(0, Number(window.saleDiscount || 0)));
  const total = subtotal - discount;
  const customerId = window.saleCustomer || '';
  const customer = state.customers.find(item => item.id === customerId);
  const method = document.getElementById('payment-method').value;
  const methodLabels = { cash: 'សាច់ប្រាក់', aba: 'ABA Pay', acleda: 'ACLEDA', wing: 'Wing', card: 'កាតធនាគារ' };
  const installment = document.getElementById('installment-toggle').checked;
  const credit = document.getElementById('credit-toggle').checked;
  const downPayment = installment ? Math.max(0, Number(document.getElementById('down-payment').value || 0)) : credit ? Math.max(0, Number(document.getElementById('credit-down-payment').value || 0)) : total;
  if ((installment || credit) && (downPayment >= total || downPayment < 0)) return showToast('ប្រាក់កក់ត្រូវតិចជាងចំនួនសរុប / Down payment must be less than the sale total.');
  if ((installment || credit) && !customer) return showToast('សូមជ្រើសរើសអតិថិជនសម្រាប់ការលក់បង់រំលស់ ឬជំពាក់ / Select a customer for financed sales.');
  if ((installment || credit) && !validPhone(customer?.phone || '')) return showToast('សូមបញ្ចូលលេខទូរស័ព្ទត្រឹមត្រូវ (កម្ពុជា ឬអន្តរជាតិ) / Enter a valid Cambodian or international phone.');
  const trackedLines = state.cart.filter(line => (state.products.find(product => product.id === line.productId)?.imeis || []).length);
  const imei = String(document.getElementById('sale-imei')?.value || '').trim();
  if (trackedLines.length > 1 || trackedLines.some(line => line.qty !== 1)) return showToast('សូមលក់ទំនិញដែលមាន IMEI មួយគ្រឿងក្នុងវិក្កយបត្រ / Only one IMEI-tracked device per invoice.');
  if (trackedLines.length && (!validIMEI(imei) || !state.products.find(product => product.id === trackedLines[0].productId).imeis.includes(imei))) return showToast('IMEI មិនមានក្នុងស្តុក / IMEI must be selected from in-stock serials.');
  if (installment && !trackedLines.length) return showToast('សូមជ្រើសរើសទំនិញដែលមាន IMEI ក្នុងស្តុក / Installment sales require an in-stock IMEI.');
  const nationalId = String(document.getElementById('sale-national-id')?.value || '').trim();
  const guarantorName = String(document.getElementById('sale-guarantor-name')?.value || '').trim();
  const guarantorPhone = String(document.getElementById('sale-guarantor-phone')?.value || '').trim();
  if (installment && (!nationalId || !guarantorName || !validPhone(guarantorPhone))) return showToast('សូមបំពេញអត្តសញ្ញាណប័ណ្ណ និងព័ត៌មានអ្នកធានាត្រឹមត្រូវ / Complete ID and valid guarantor details.');
  const creditDueDate = String(document.getElementById('credit-due-date')?.value || '');
  if (credit && (!creditDueDate || creditDueDate < dateKey())) return showToast('សូមជ្រើសថ្ងៃសងថ្ងៃនេះ ឬថ្ងៃក្រោយ / Choose a due date today or later.');
  if (state.cart.some(line => (state.products.find(product => product.id === line.productId)?.stock || 0) < line.qty)) return showToast('ស្តុកមិនគ្រប់គ្រាន់ទេ។ សូមពិនិត្យចំនួនទំនិញ។');
  const now = new Date();
  const months = installment ? Number(document.getElementById('installment-months').value) : 0;
  const rate = installment ? Math.max(0, Number(document.getElementById('installment-rate').value || 0)) : 0;
  const rateType = installment ? document.getElementById('installment-rate-type').value : 'annual';
  const serviceFee = installment ? Math.max(0, Number(document.getElementById('service-fee').value || 0)) : 0;
  const adminFee = installment ? Math.max(0, Number(document.getElementById('admin-fee').value || 0)) : 0;
  const financedPrincipal = Math.max(0, total - downPayment + serviceFee + adminFee);
  const interest = installment ? financedPrincipal * rate / 100 * (rateType === 'monthly' ? months : months / 12) : 0;
  const financeDue = installment || credit ? financedPrincipal + interest : total;
  const totalDue = downPayment + (installment || credit ? financeDue : 0);
  const invoice = {
    id: makeInvoiceId(), createdAt: now.toISOString(), customerId: customer?.id || '', customerName: customer?.name || 'អតិថិជនទូទៅ',
    customerPhone: customer?.phone || '', nationalId, guarantorName, guarantorPhone, imei,
    items: state.cart.map(line => ({ ...line, cost: state.products.find(product => product.id === line.productId)?.cost || 0, imei: trackedLines.some(tracked => tracked.productId === line.productId) ? imei : '' })),
    subtotal, discount, total, totalDue, saleType: installment ? 'installment' : credit ? 'credit' : 'cash',
    interestRate: rate, interestRateType: rateType, interest, serviceFee, adminFee, dueDate: credit ? creditDueDate : '',
    paymentMethod: method, paymentLabel: methodLabels[method], amountPaid: downPayment, status: downPayment >= totalDue ? 'paid' : 'pending',
    schedule: [], paymentHistory: [{ date: now.toISOString(), amount: downPayment, method: methodLabels[method], note: installment || credit ? 'ប្រាក់កក់ / Down payment' : 'ទូទាត់ពេញ / Paid' }]
  };
  if (installment && financeDue > 0) {
    const balance = financeDue;
    const baseAmount = Math.floor(balance / months * 100) / 100;
    const monthlyPrincipal = Math.floor(financedPrincipal / months * 100) / 100;
    const monthlyInterest = Math.floor(interest / months * 100) / 100;
    let remaining = balance;
    let remainingPrincipal = financedPrincipal;
    invoice.schedule = Array.from({ length: months }, (_, index) => {
      const amount = index === months - 1 ? Math.round(remaining * 100) / 100 : baseAmount;
      remaining -= amount;
      const principal = index === months - 1 ? Math.round(remainingPrincipal * 100) / 100 : monthlyPrincipal;
      remainingPrincipal -= principal;
      const monthlyInterestAmount = index === months - 1 ? Math.round((interest - monthlyInterest * (months - 1)) * 100) / 100 : monthlyInterest;
      return { dueDate: monthDate(dateKey(now), index + 1), amount, principal, interest: monthlyInterestAmount, balance: Math.max(0, Math.round(remainingPrincipal * 100) / 100), paid: 0, status: 'pending' };
    });
  } else if (credit && financeDue > 0) {
    invoice.schedule = [{ dueDate: creditDueDate, amount: financeDue, principal: financeDue, interest: 0, balance: 0, paid: 0, status: 'pending' }];
  }
  state.cart.forEach(line => {
    const product = state.products.find(item => item.id === line.productId);
    product.stock -= line.qty;
    if (product.imeis?.length && line.productId === trackedLines[0].productId) product.imeis = product.imeis.filter(serial => serial !== imei);
  });
  if (customer) customer.points += Math.floor(total / 10);
  state.invoices.push(invoice);
  audit('sale', `${invoice.id} ${invoice.saleType} ${invoice.total}`);
  state.cart = [];
  window.saleDiscount = 0;
  window.saleCustomer = '';
  window.saleInstallment = false;
  window.saleCredit = false;
  window.saleDownPayment = null;
  window.saleIMEI = ''; window.saleNationalId = ''; window.saleGuarantorName = ''; window.saleGuarantorPhone = '';
  persist();
  clearSaleDraft();
  showToast(`បានបង្កើតវិក្កយបត្រ ${invoice.id} ដោយជោគជ័យ`);
  navigate('invoices');
  showInvoiceDetail(invoice);
}
function showInvoiceDetail(invoice) {
  const schedule = invoice.schedule || [];
  const footer = `<div class="print-toolbar"><select id="print-size"><option value="a4">A4</option><option value="a5">A5</option><option value="thermal">Thermal 80mm</option><option value="thermal-58">Thermal 58mm</option></select><button class="btn" data-action="print-invoice" data-id="${invoice.id}">⎙ ព្រីនវិក្កយបត្រ</button>${schedule.length ? `<button class="btn btn-primary" data-action="print-schedule" data-id="${invoice.id}">⎙ ព្រីនតារាងរំលស់ (A4)</button>` : ''}</div>`;
  showModal(`វិក្កយបត្រ ${escapeHtml(invoice.id)}`, `បង្កើតនៅ ${displayDate(invoice.createdAt, true)}`, `<div class="detail-grid"><div class="detail-box"><small>អតិថិជន</small><b>${escapeHtml(invoice.customerName)}</b></div><div class="detail-box"><small>សរុបវិក្កយបត្រ</small><b>${money(invoice.total)}</b></div><div class="detail-box"><small>ស្ថានភាព</small><b>${statusPill(invoice.status)}</b></div></div>
    <div class="table-wrap"><table><thead><tr><th>ទំនិញ</th><th>ចំនួន</th><th>តម្លៃ</th><th>សរុប</th></tr></thead><tbody>${invoice.items.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${item.qty}</td><td>${money(item.price)}</td><td>${money(item.qty * item.price)}</td></tr>`).join('')}</tbody></table></div>
    <div class="summary-row"><span>សរុបរង</span><b>${money(invoice.subtotal)}</b></div><div class="summary-row"><span>បញ្ចុះតម្លៃ</span><b>− ${money(invoice.discount)}</b></div><div class="summary-row total"><span>សរុប</span><b>${money(invoice.total)}</b></div>
    ${schedule.length ? `<h3 class="section-title" style="margin:15px 0 8px">តារាងបង់រំលស់ (${schedule.length} ខែ)</h3><div class="table-wrap"><table><thead><tr><th>លើកទី</th><th>ថ្ងៃត្រូវបង់</th><th>ចំនួន</th><th>បានបង់</th><th>ស្ថានភាព</th></tr></thead><tbody>${schedule.map((row, index) => `<tr><td>${index + 1}</td><td>${displayDate(`${row.dueDate}T00:00:00`)}</td><td>${money(row.amount)}</td><td>${money(row.paid)}</td><td>${statusPill(row.status !== 'paid' && row.dueDate < dateKey() ? 'overdue' : row.status)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <h3 class="section-title" style="margin:15px 0 8px">ប្រវត្តិទូទាត់</h3>${(invoice.paymentHistory || []).map(payment => `<div class="summary-row"><span>${displayDate(payment.date, true)} · ${escapeHtml(payment.method)}</span><b>${money(payment.amount)}</b></div>`).join('')}`,
    `<button class="btn" data-action="close-modal">បិទ</button>${isAdmin() && invoice.status !== 'voided' ? `<button class="btn btn-danger" data-action="delete-invoice" data-id="${invoice.id}">បោះបង់វិក្កយបត្រ</button>` : ''}${footer}`, true);
  const select = modalRoot.querySelector('#print-size');
  if (select) select.value = printSize;
  if (select) select.addEventListener('change', () => { printSize = select.value; });
}
function printDocument(invoice, scheduleOnly = false) {
  if (!invoice) return showToast('រកមិនឃើញវិក្កយបត្រនេះទេ។');
  const sizeSelect = modalRoot.querySelector('#print-size');
  if (sizeSelect) printSize = sizeSelect.value;
  const items = scheduleOnly ? [] : invoice.items;
  const customer = state.customers.find(item => item.id === invoice.customerId);
  const productRows = items.map((item, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(item.name)}<br><small>${escapeHtml(item.sku || '')}</small></td><td>${item.qty}</td><td>${money(item.price)}</td><td>${money(item.qty * item.price)}</td></tr>`).join('');
  const scheduleRows = (invoice.schedule || []).map((item, index) => `<tr><td>${index + 1}</td><td>${displayDate(`${item.dueDate}T00:00:00`)}</td><td>${money(item.amount)}</td><td>${money(item.principal || 0)}</td><td>${money(item.interest || 0)}</td><td>${money(item.balance || 0)}</td><td>${money(item.paid || 0)}</td><td>${item.status === 'paid' ? 'បានបង់' : item.dueDate < dateKey() ? 'ហួសកំណត់' : 'មិនទាន់បង់'}</td></tr>`).join('');
  const html = `<div id="print-root"><article class="print-document"><header class="print-header"><h1>${escapeHtml(state.settings.shopName)}</h1><p>${escapeHtml(state.settings.address)}</p><p>ទូរស័ព្ទ៖ ${escapeHtml(state.settings.phone)}</p><h2>${scheduleOnly ? 'តារាងបង់រំលស់' : 'វិក្កយបត្រ'}</h2></header>
    <div class="print-meta"><span>លេខ៖ <b>${invoice.id}</b></span><span>កាលបរិច្ឆេទ៖ ${displayDate(invoice.createdAt, true)}</span></div>
    <p>អតិថិជន៖ <b>${escapeHtml(invoice.customerName || 'អតិថិជនទូទៅ')}</b></p><p>ទូរស័ព្ទ៖ ${escapeHtml(customer?.phone || invoice.customerPhone || '—')}</p>
    ${scheduleOnly ? `<p>ចំនួនសរុប៖ <b>${money(invoice.totalDue ?? invoice.total)}</b> · ប្រាក់កក់៖ <b>${money(invoice.amountPaid - (invoice.schedule || []).reduce((sum, item) => sum + (item.paid || 0), 0))}</b> · នៅសល់៖ <b>${money(invoiceBalance(invoice))}</b></p><p>លេខអត្តសញ្ញាណ៖ ${escapeHtml(invoice.nationalId || '—')} · អ្នកធានា៖ ${escapeHtml(invoice.guarantorName || '—')} · ទូរស័ព្ទ៖ ${escapeHtml(invoice.guarantorPhone || '—')} · IMEI៖ ${escapeHtml(invoice.imei || '—')}</p><table><thead><tr><th>លើក</th><th>ថ្ងៃត្រូវបង់</th><th>បង់សរុប</th><th>ប្រាក់ដើម</th><th>ការប្រាក់</th><th>នៅសល់</th><th>បានបង់</th><th>ស្ថានភាព</th></tr></thead><tbody>${scheduleRows}</tbody></table>` :
    `<table><thead><tr><th>#</th><th>ទំនិញ</th><th>ចំនួន</th><th>តម្លៃ</th><th>សរុប</th></tr></thead><tbody>${productRows}</tbody></table>
    <div class="print-total"><div><span>សរុបរង</span><b>${money(invoice.subtotal)}</b></div><div><span>បញ្ចុះតម្លៃ</span><b>− ${money(invoice.discount)}</b></div><div class="grand"><span>សរុបត្រូវបង់</span><b>${money(invoice.totalDue ?? invoice.total)}</b></div><div><span>បានទូទាត់</span><b>${money(invoice.amountPaid)}</b></div><div><span>នៅសល់</span><b>${money(invoiceBalance(invoice))}</b></div></div>
    <p>ទូទាត់តាម៖ ${escapeHtml(invoice.paymentLabel || invoice.paymentMethod)}</p>${invoice.schedule?.length ? `<p>លក្ខខណ្ឌ៖ បង់រំលស់ ${invoice.schedule.length} ខែ</p>` : ''}`}
    <p class="print-note">សូមអរគុណដែលបានគាំទ្រហាងយើងខ្ញុំ!</p><div class="print-signatures"><span>អតិថិជន</span><span>អ្នកលក់</span><span>អ្នកគ្រប់គ្រង</span></div></article></div>`;
  let printRoot = document.getElementById('print-root');
  if (printRoot) printRoot.remove();
  document.body.insertAdjacentHTML('beforeend', html);
  document.body.classList.remove('print-a4', 'print-a5', 'print-thermal', 'print-thermal-58');
  document.body.classList.add(`print-${printSize}`);
  window.setTimeout(() => window.print(), 80);
}
function recordInstallmentPayment(invoice, installmentIndex) {
  const row = invoice.schedule?.[installmentIndex];
  if (!row) return showToast('មិនឃើញកាលវិភាគបង់ប្រាក់។');
  const remaining = Math.max(0, row.amount - row.paid);
  showModal('កត់ត្រាការបង់ប្រាក់', `${invoice.id} · ការបង់លើកទី ${installmentIndex + 1}`, `<form id="payment-form" class="form-grid"><div class="form-field"><label>ចំនួនត្រូវបង់នៅសល់</label><input value="${money(remaining)}" disabled></div><div class="form-field"><label>ចំនួនទឹកប្រាក់ដែលបានបង់ *</label><input name="amount" type="number" min=".01" max="${remaining}" step=".01" value="${remaining}" required></div><div class="form-field full"><label>ទូទាត់តាម</label><select name="method"><option>សាច់ប្រាក់</option><option>ABA Pay</option><option>ACLEDA</option><option>Wing</option><option>កាតធនាគារ</option></select></div></form>`, `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="payment-form">កត់ត្រាការបង់</button>`);
  modalRoot.querySelector('#payment-form').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get('amount'));
    if (!(amount > 0) || amount > remaining) return showToast(`សូមបញ្ចូលចំនួនចន្លោះ 0 និង ${money(remaining)}។`);
    row.paid = Math.round((row.paid + amount) * 100) / 100;
    row.status = row.paid >= row.amount ? 'paid' : 'partial';
    invoice.amountPaid = Math.min(invoice.totalDue ?? invoice.total, Math.round((invoice.amountPaid + amount) * 100) / 100);
    invoice.status = invoice.amountPaid >= (invoice.totalDue ?? invoice.total) ? 'paid' : 'pending';
    invoice.paymentHistory.push({ date: new Date().toISOString(), amount, method: form.get('method'), note: `បង់លើកទី ${installmentIndex + 1}` });
    audit('installment-payment', `${invoice.id} ${amount}`);
    persist(); closeModal(); render(); showToast('បានកត់ត្រាការបង់ប្រាក់រួចរាល់។');
  };
}
function recordCreditPayment(invoice) {
  if (!invoice || invoice.saleType !== 'credit') return showToast('មិនឃើញគណនីលក់ជំពាក់ / Credit account not found.');
  const remaining = invoiceBalance(invoice);
  if (remaining <= .009) return showToast('បំណុលនេះបានសងរួចហើយ / This balance is already paid.');
  showModal('កត់ត្រាការសងបំណុល / Credit payment', `${invoice.id} · ${escapeHtml(invoice.customerName)}`, `<form id="credit-payment-form" class="form-grid"><div class="form-field"><label>សមតុល្យនៅសល់ / Balance</label><input value="${money(remaining)}" disabled></div><div class="form-field"><label>ចំនួនប្រាក់សង / Amount *</label><input name="amount" type="number" min=".01" max="${remaining}" step=".01" value="${remaining}" required></div><div class="form-field"><label>ទូទាត់តាម / Method</label><select name="method"><option value="cash">Cash</option><option value="aba">ABA / KHQR</option><option value="bank">Bank</option></select></div></form>`, '<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" type="submit" form="credit-payment-form">រក្សាទុកការសង</button>');
  modalRoot.querySelector('#credit-payment-form').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Math.round(Number(form.get('amount')) * 100) / 100;
    if (!(amount > 0) || amount - remaining > .009) return showToast('ចំនួនសងលើសសមតុល្យ / Payment exceeds balance.');
    invoice.amountPaid = Math.min(Number(invoice.totalDue ?? invoice.total), Math.round((Number(invoice.amountPaid || 0) + amount) * 100) / 100);
    invoice.status = invoiceBalance(invoice) <= .009 ? 'paid' : 'partial';
    const row = invoice.schedule?.[0];
    if (row) {
      row.paid = Math.min(row.amount, Math.round((Number(row.paid || 0) + amount) * 100) / 100);
      row.status = row.paid >= row.amount ? 'paid' : 'partial';
    }
    invoice.paymentHistory ||= [];
    invoice.paymentHistory.push({ date: new Date().toISOString(), amount, method: form.get('method'), note: 'Credit repayment' });
    audit('credit-payment', `${invoice.id} ${amount}`);
    persist(); closeModal(); render(); showToast('បានកត់ត្រាការសងប្រាក់ / Payment recorded.');
  };
}
function shiftCashActivity(startedAt, method, currency) {
  const sales = activeInvoices().filter(invoice => invoice.createdAt >= startedAt).flatMap(invoice => invoice.paymentHistory || [])
    .filter(payment => payment.date >= startedAt && (payment.method === 'សាច់ប្រាក់' || payment.method === 'cash'))
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const entries = (state.ledger || []).filter(entry => (entry.createdAt ? entry.createdAt >= startedAt : new Date(entry.date) >= new Date(startedAt)) && entry.method === method && entry.currency === currency)
    .reduce((sum, entry) => sum + (entry.type === 'income' ? 1 : -1) * Number(entry.amount || 0), 0);
  return currency === 'KHR' ? entries + sales * EXCHANGE_RATE : entries + sales;
}
function openShift() {
  if (state.currentShift) return showToast('មានវេនបើករួចហើយ / A shift is already open.');
  const openingUSD = Number(document.getElementById('shift-opening-usd').value);
  const openingKHR = Number(document.getElementById('shift-opening-khr').value);
  if (!Number.isFinite(openingUSD) || openingUSD < 0 || !Number.isFinite(openingKHR) || openingKHR < 0) return showToast('សូមបញ្ចូលសមតុល្យបើកវេនត្រឹមត្រូវ / Enter valid opening balances.');
  state.currentShift = { id: uid('sh'), startedAt: new Date().toISOString(), openingUSD, openingKHR, user: currentUser().name };
  audit('shift-open', `${openingUSD} USD, ${openingKHR} KHR`);
  persist(); render(); showToast('បានបើកវេន / Shift opened.');
}
function closeShift() {
  if (!state.currentShift) return showToast('មិនមានវេនបើកទេ / No open shift.');
  const countedUSD = Number(document.getElementById('shift-count-usd').value);
  const countedKHR = Number(document.getElementById('shift-count-khr').value);
  if (!Number.isFinite(countedUSD) || countedUSD < 0 || !Number.isFinite(countedKHR) || countedKHR < 0) return showToast('សូមបញ្ចូលចំនួនសាច់ប្រាក់ដែលរាប់បាន / Enter valid counted cash amounts.');
  const shift = state.currentShift;
  const expectedUSD = shift.openingUSD + shiftCashActivity(shift.startedAt, 'cash', 'USD');
  const expectedKHR = shift.openingKHR + shiftCashActivity(shift.startedAt, 'cash', 'KHR');
  const closed = { ...shift, endedAt: new Date().toISOString(), countedUSD, countedKHR, expectedUSD, expectedKHR, varianceUSD: countedUSD - expectedUSD, varianceKHR: countedKHR - expectedKHR };
  state.shifts.unshift(closed); state.currentShift = null;
  audit('shift-close', `${closed.varianceUSD} USD, ${closed.varianceKHR} KHR variance`);
  persist(); render(); showToast('បានបិទវេន និងរក្សាទុកការផ្ទៀងផ្ទាត់ / Shift reconciled.');
}
function exportCsv(filename, rows) {
  const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = filename; link.click();
  URL.revokeObjectURL(link.href);
}
function downloadBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `mobile-pos-backup-${dateKey()}.json`; link.click(); URL.revokeObjectURL(link.href);
}
function showBackupRestore() {
  showModal('ស្តារទិន្នន័យ', 'ជ្រើសរើសឯកសារ JSON ដែលបានទាញយកពីកម្មវិធីនេះ។ ការស្តារនឹងជំនួសទិន្នន័យបច្ចុប្បន្ន។', `<div class="form-field"><label>ឯកសារបម្រុងទុក</label><input type="file" id="restore-file" accept="application/json"></div>`, `<button class="btn" data-action="close-modal">បោះបង់</button><button class="btn btn-primary" data-action="confirm-restore">ស្តារទិន្នន័យ</button>`);
}
function stopScanner() {
  if (scanFrame) cancelAnimationFrame(scanFrame);
  scanFrame = null;
  if (scanStream) scanStream.getTracks().forEach(track => track.stop());
  scanStream = null;
}
async function openScanner() {
  showModal('ស្កេនបាកូដ / QR', 'តម្រឹមបាកូដក្នុងប្រអប់ស្កេន ឬស្វែងរកតាមលេខកូដ។', `<div class="scan-frame"><video id="scanner-video" autoplay muted playsinline></video><span class="scan-line"></span></div><p class="scan-help" id="scanner-status">កំពុងត្រៀមកាមេរ៉ា…</p><div class="form-field" style="margin-top:12px"><label>បញ្ចូលលេខកូដដោយដៃ</label><input id="manual-barcode" placeholder="ស្កេន ឬវាយ SKU រួចចុច Enter"></div>`, `<button class="btn" data-action="close-modal">បិទ</button>`);
  const manual = modalRoot.querySelector('#manual-barcode');
  manual.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); findBarcode(manual.value); } });
  if (!navigator.mediaDevices?.getUserMedia) {
    modalRoot.querySelector('#scanner-status').textContent = 'ឧបករណ៍នេះមិនគាំទ្រកាមេរ៉ា។ សូមបញ្ចូលលេខកូដដោយដៃ។';
    return;
  }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = modalRoot.querySelector('#scanner-video');
    video.srcObject = scanStream;
    if (!('BarcodeDetector' in window)) {
      modalRoot.querySelector('#scanner-status').textContent = 'Browser នេះមិនគាំទ្រការស្គាល់បាកូដស្វ័យប្រវត្តិទេ។ អាចបញ្ចូលលេខកូដដោយដៃ។';
      return;
    }
    const detector = new BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a', 'upc_e'] });
    const scan = async () => {
      if (!video.isConnected) return;
      if (video.readyState >= 2) {
        try {
          const codes = await detector.detect(video);
          if (codes.length) { findBarcode(codes[0].rawValue); return; }
        } catch (error) {
          console.error('Barcode detection failed.', error);
          modalRoot.querySelector('#scanner-status').textContent = 'ស្កេនមិនបាន។ សូមបញ្ចូលលេខកូដដោយដៃ។';
          return;
        }
      }
      scanFrame = requestAnimationFrame(scan);
    };
    scanFrame = requestAnimationFrame(scan);
    modalRoot.querySelector('#scanner-status').textContent = 'កាមេរ៉ារួចរាល់។ ដាក់បាកូដក្នុងប្រអប់ស្កេន។';
  } catch (error) {
    console.error('Camera access failed.', error);
    modalRoot.querySelector('#scanner-status').textContent = 'មិនអាចចូលប្រើកាមេរ៉ាបានទេ។ សូមអនុញ្ញាតសិទ្ធិ ឬបញ្ចូលកូដដោយដៃ។';
  }
}
function findBarcode(code) {
  const value = String(code || '').trim();
  const product = state.products.find(item => item.sku.toLowerCase() === value.toLowerCase() || (item.imeis || []).includes(value));
  if (!product) { showToast(`រកមិនឃើញផលិតផលសម្រាប់កូដ ${code} ទេ។`); return; }
  if ((product.imeis || []).includes(value)) window.saleIMEI = value;
  addCart(product.id);
  closeModal();
}
function addCart(productId) {
  const product = state.products.find(item => item.id === productId);
  if (!product) return;
  const line = state.cart.find(item => item.productId === productId);
  if ((line?.qty || 0) >= product.stock) return showToast('ចំនួនក្នុងស្តុកមិនគ្រប់គ្រាន់ទេ។');
  if (line) line.qty++;
  else state.cart.push({ productId, name: product.name, sku: product.sku, price: product.price, qty: 1 });
  persist(); render();
}
function deleteProduct(productId) {
  const product = state.products.find(item => item.id === productId);
  if (!product) return;
  showAdminPin(() => {
    state.products = state.products.filter(item => item.id !== productId);
    state.cart = state.cart.filter(item => item.productId !== productId);
    persist(); render(); showToast('បានលុបទំនិញចេញពីស្តុក។');
  }, `បញ្ចូលលេខកូដ Admin ដើម្បីលុប “${product.name}”។`);
}
function deleteInvoice(invoiceId) {
  const invoice = state.invoices.find(item => item.id === invoiceId);
  if (!invoice || invoice.status === 'voided') return;
  if (!isAdmin()) return showToast('មានតែ Admin ប៉ុណ្ណោះអាចបោះបង់វិក្កយបត្រ / Admin only.');
  if ((invoice.paymentHistory || []).length > 1 || (invoice.schedule || []).some(row => Number(row.paid || 0) > .009)) return showToast('មិនអាចបោះបង់បានទេ៖ មានប្រវត្តិសងប្រាក់។ សូមដោះស្រាយការសងប្រាក់ជាមុន / Cannot void after repayments.');
  showModal('បោះបង់វិក្កយបត្រ / Void invoice', `បញ្ចូល Admin PIN និងមូលហេតុ ដើម្បីស្តារស្តុកវិញ។ ${escapeHtml(invoice.id)}`, `<form id="void-invoice-form" class="form-grid"><div class="form-field"><label>Admin PIN</label><input name="pin" type="password" inputmode="numeric" required></div><div class="form-field full"><label>មូលហេតុ / Reason</label><input name="reason" required minlength="4"></div></form>`, '<button class="btn" data-action="close-modal">ត្រឡប់</button><button class="btn btn-danger" type="submit" form="void-invoice-form">បោះបង់វិក្កយបត្រ</button>');
  modalRoot.querySelector('#void-invoice-form').onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.pin !== state.settings.adminPin) return showToast('Admin PIN មិនត្រឹមត្រូវ / Incorrect PIN.');
    if (!String(data.reason || '').trim()) return showToast('សូមបញ្ចូលមូលហេតុ / Enter a reason.');
    invoice.items.forEach(line => {
      const product = state.products.find(item => item.id === line.productId);
      if (product) {
        product.stock += line.qty;
        if (line.imei) { product.imeis ||= []; if (!product.imeis.includes(line.imei)) product.imeis.push(line.imei); }
      }
    });
    const customer = state.customers.find(item => item.id === invoice.customerId);
    if (customer) customer.points = Math.max(0, customer.points - Math.floor(invoice.total / 10));
    invoice.status = 'voided'; invoice.voidedAt = new Date().toISOString(); invoice.voidReason = String(data.reason).trim();
    audit('invoice-void', `${invoice.id}: ${invoice.voidReason}`);
    persist(); closeModal(); render(); showToast('បានបោះបង់ និងស្តារស្តុកវិញ / Voided; stock restored.');
  };
}
function showCustomerHistory(customer) {
  const invoices = activeInvoices().filter(invoice => invoice.customerId === customer.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  showModal(`ប្រវត្តិទិញ · ${escapeHtml(customer.name)}`, `${escapeHtml(customer.phone)} · ពិន្ទុស្មោះត្រង់ ${customer.points}`, `<div class="table-wrap"><table><thead><tr><th>វិក្កយបត្រ</th><th>កាលបរិច្ឆេទ</th><th>ចំនួនទំនិញ</th><th>សរុប</th><th>ស្ថានភាព</th><th></th></tr></thead><tbody>${invoices.length ? invoices.map(invoice => `<tr><td><b>${invoice.id}</b></td><td>${displayDate(invoice.createdAt)}</td><td>${invoice.items.reduce((sum, item) => sum + item.qty, 0)}</td><td>${money(invoice.total)}</td><td>${statusPill(invoice.status)}</td><td><button class="action-link" data-action="invoice-detail" data-id="${invoice.id}">មើល</button></td></tr>`).join('') : '<tr><td colspan="6" class="table-empty">មិនទាន់មានប្រវត្តិការទិញ</td></tr>'}</tbody></table></div>`, '<button class="btn" data-action="close-modal">បិទ</button>', true);
}
function showStockLog() {
  const rows = [...state.stockLogs].sort((a, b) => b.date.localeCompare(a.date));
  showModal('ប្រវត្តិនាំចូលស្តុក', 'បញ្ជីកំណត់ត្រានាំចូលផលិតផល។', `<div class="table-wrap"><table><thead><tr><th>កាលបរិច្ឆេទ</th><th>ផលិតផល</th><th>ចំនួន</th><th>ថ្លៃដើម</th><th>អ្នកផ្គត់ផ្គង់/ចំណាំ</th><th>អ្នកកត់ត្រា</th></tr></thead><tbody>${rows.length ? rows.map(row => `<tr><td>${displayDate(row.date, true)}</td><td><b>${escapeHtml(row.productName)}</b></td><td>+${row.qty}</td><td>${money(row.cost)}</td><td>${escapeHtml(row.note || '—')}</td><td>${escapeHtml(row.user)}</td></tr>`).join('') : '<tr><td colspan="6" class="table-empty">មិនទាន់មានកំណត់ត្រានាំចូល</td></tr>'}</tbody></table></div>`, '<button class="btn" data-action="close-modal">បិទ</button>', true);
}

document.addEventListener('click', event => {
  const nav = event.target.closest('[data-navigate]');
  if (nav) { navigate(nav.dataset.navigate); return; }
  const navItem = event.target.closest('[data-view]');
  if (navItem) { navigate(navItem.dataset.view); return; }
  const category = event.target.closest('[data-category]');
  if (category) { state.activeCategory = category.dataset.category; render(); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action, id = button.dataset.id;
  if (action === 'close-modal') closeModal();
  else if (action === 'backdrop-close' && event.target === button) closeModal();
  else if (action === 'add-product') isAdmin() ? showProductForm() : showToast('ត្រូវការសិទ្ធិ Admin។');
  else if (action === 'edit-product') { const product = state.products.find(item => item.id === id); if (product && isAdmin()) showProductForm(product); else showToast('ត្រូវការសិទ្ធិ Admin។'); }
  else if (action === 'add-customer' || action === 'quick-customer') showCustomerForm(action === 'quick-customer');
  else if (action === 'add-user') isAdmin() ? showAddUser() : showToast('ត្រូវការសិទ្ធិ Admin។');
  else if (action === 'add-cart') addCart(id);
  else if (action === 'qty-plus') addCart(id);
  else if (action === 'qty-minus') {
    const line = state.cart.find(item => item.productId === id);
    if (line) { line.qty--; if (line.qty <= 0) state.cart = state.cart.filter(item => item.productId !== id); persist(); render(); }
  } else if (action === 'remove-cart') { state.cart = state.cart.filter(item => item.productId !== id); persist(); render(); }
  else if (action === 'checkout') createInvoice();
  else if (action === 'scan') openScanner();
  else if (action === 'stock-in') {
    const product = state.products.find(item => item.id === id);
    if (product) showStockIn(product);
  } else if (action === 'stock-log') showStockLog();
  else if (action === 'delete-product') deleteProduct(id);
  else if (action === 'credit-payment') recordCreditPayment(state.invoices.find(item => item.id === id));
  else if (action === 'shift-open') openShift();
  else if (action === 'shift-close') closeShift();
  else if (action === 'users') { activeView = 'users'; document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active')); document.getElementById('breadcrumb-current').textContent = 'អ្នកប្រើប្រាស់ / Users'; render(); }
  else if (action === 'print-ledger') {
    const entry = state.ledger.find(item => item.id === id);
    if (entry) printLedgerReceipt(entry);
  }
  else if (action === 'invoice-detail') {
    const invoice = state.invoices.find(item => item.id === id);
    if (invoice) showInvoiceDetail(invoice);
  } else if (action === 'print-invoice') printDocument(state.invoices.find(item => item.id === id));
  else if (action === 'print-schedule') printDocument(state.invoices.find(item => item.id === id), true);
  else if (action === 'delete-invoice') deleteInvoice(id);
  else if (action === 'record-payment') recordInstallmentPayment(state.invoices.find(item => item.id === id), Number(button.dataset.index));
  else if (action === 'customer-history') {
    const customer = state.customers.find(item => item.id === id);
    if (customer) showCustomerHistory(customer);
  } else if (action === 'installment-reminders') {
    const due = allScheduleRows().filter(row => row.status !== 'paid' && row.dueDate <= dateKey());
    showModal('បញ្ជីរំលឹកការបង់ប្រាក់', 'បញ្ជីកាលបរិច្ឆេទដែលត្រូវបង់ ឬហួសកំណត់។', `<div class="table-wrap"><table><thead><tr><th>អតិថិជន</th><th>ទូរស័ព្ទ</th><th>វិក្កយបត្រ</th><th>ថ្ងៃបង់</th><th>ចំនួន</th><th>ស្ថានភាព</th></tr></thead><tbody>${due.length ? due.map(row => `<tr><td>${escapeHtml(row.invoice.customerName)}</td><td>${escapeHtml(row.invoice.customerPhone || '—')}</td><td>${row.invoice.id}</td><td>${displayDate(`${row.dueDate}T00:00:00`)}</td><td>${money(row.amount - row.paid)}</td><td>${statusPill(row.dueDate < dateKey() ? 'overdue' : row.status)}</td></tr>`).join('') : '<tr><td colspan="6" class="table-empty">គ្មានការបង់ដែលដល់កំណត់នៅថ្ងៃនេះ</td></tr>'}</tbody></table></div>`, '<button class="btn" data-action="close-modal">បិទ</button>', true);
  } else if (action === 'delete-user') {
    if (!isAdmin()) return showToast('ត្រូវការសិទ្ធិ Admin។');
    const user = state.users.find(item => item.id === id);
    if (user && confirm(`លុបគណនី ${user.name}?`)) { state.users = state.users.filter(item => item.id !== id); persist(); render(); }
  } else if (action === 'dashboard-export') exportCsv(`sales-${dateKey()}.csv`, [['វិក្កយបត្រ', 'អតិថិជន', 'កាលបរិច្ឆេទ', 'សរុប'], ...activeInvoices().map(item => [item.id, item.customerName, displayDate(item.createdAt), item.total])]);
  else if (action === 'export-invoices') exportCsv(`invoices-${dateKey()}.csv`, [['លេខវិក្កយបត្រ', 'អតិថិជន', 'ទូរស័ព្ទ', 'កាលបរិច្ឆេទ', 'ចំនួនសរុប', 'បានបង់', 'នៅសល់'], ...activeInvoices().map(item => [item.id, item.customerName, item.customerPhone, item.createdAt, item.total, item.amountPaid, invoiceBalance(item)])]);
  else if (action === 'export-report') exportCsv(`report-${dateKey()}.csv`, [['លេខវិក្កយបត្រ', 'អតិថិជន', 'កាលបរិច្ឆេទ', 'ចំណូល', 'ថ្លៃដើម', 'ចំណេញ'], ...activeInvoices().map(invoice => [invoice.id, invoice.customerName, invoice.createdAt, invoice.total, invoice.items.reduce((sum, item) => sum + item.cost * item.qty, 0), invoice.total - invoice.items.reduce((sum, item) => sum + item.cost * item.qty, 0)])]);
  else if (action === 'print-sample') printDocument({ id: 'SAMPLE-0001', createdAt: new Date().toISOString(), customerName: 'អតិថិជនគំរូ', customerPhone: '012 345 678', items: [{ name: 'ទំនិញគំរូ', sku: 'SKU-001', qty: 1, price: 10 }], subtotal: 10, discount: 0, total: 10, amountPaid: 10, paymentLabel: 'សាច់ប្រាក់', schedule: [] });
  else if (action === 'backup-data') downloadBackup();
  else if (action === 'restore-data') showBackupRestore();
  else if (action === 'confirm-restore') {
    const file = modalRoot.querySelector('#restore-file').files[0];
    if (!file) return showToast('សូមជ្រើសរើសឯកសារ JSON ជាមុនសិន។');
    file.text().then(text => {
      const restored = JSON.parse(text);
      if (!restored.products || !restored.customers || !restored.users || !restored.invoices || !restored.settings) throw new Error('Backup format is incomplete.');
      state = { ...structuredClone(initialState), ...restored };
      persist(); closeModal(); navigate('dashboard'); showToast('បានស្តារទិន្នន័យដោយជោគជ័យ។');
    }).catch(error => { console.error('Backup restore failed.', error); showToast('មិនអាចស្តារឯកសារនេះបានទេ។ សូមពិនិត្យទម្រង់ JSON។'); });
  }
});

function printLedgerReceipt(entry) {
  const amount = entry.currency === 'KHR' ? `៛${Number(entry.amount).toLocaleString()}` : money(entry.amount);
  const html = `<div id="print-root"><article class="print-document"><header class="print-header"><h1>${escapeHtml(state.settings.shopName)}</h1><p>${escapeHtml(state.settings.address)}</p><h2>បង្កាន់ដៃចំណូល-ចំណាយ / Finance Receipt</h2></header><div class="print-meta"><span>លេខយោង៖ <b>${escapeHtml(entry.id)}</b></span><span>${displayDate(entry.date)}</span></div><p>ប្រភេទ / Type៖ ${escapeHtml(entry.type)}</p><p>ប្រភេទរង / Category៖ ${escapeHtml(entry.category)}</p><p>ព័ត៌មាន៖ ${escapeHtml(entry.description)}</p><p>អ្នកផ្គត់ផ្គង់៖ ${escapeHtml(entry.supplier || '—')} · យោង៖ ${escapeHtml(entry.reference || '—')}</p><h2>${amount}</h2><p>គណនី៖ ${escapeHtml(entry.method)}</p><div class="print-signatures"><span>អ្នកទទួល</span><span>អ្នកកត់ត្រា</span></div></article></div>`;
  document.getElementById('print-root')?.remove();
  document.body.insertAdjacentHTML('beforeend', html);
  document.body.classList.remove('print-a4', 'print-a5', 'print-thermal', 'print-thermal-58');
  document.body.classList.add('print-a4');
  window.setTimeout(() => window.print(), 80);
}

document.addEventListener('submit', event => {
  const form = event.target;
  const formId = form.getAttribute('id');
  if (formId === 'pin-form') return;
  event.preventDefault();
  if (formId === 'product-form') {
    if (!isAdmin()) return showToast('ត្រូវការសិទ្ធិ Admin។');
    const data = Object.fromEntries(new FormData(form));
    const existing = state.products.find(item => item.id === data.id);
    const imeis = String(data.imeis || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if (state.products.some(item => item.id !== data.id && item.sku.toLowerCase() === data.sku.trim().toLowerCase())) return showToast('លេខ SKU នេះមានរួចហើយ / SKU already exists.');
    if (new Set(imeis.map(value => value.toLowerCase())).size !== imeis.length || imeis.some(value => !validIMEI(value))) return showToast('IMEI/Serial មិនត្រឹមត្រូវ ឬស្ទួន / Invalid or duplicate serial.');
    if (imeis.length && imeis.length !== Number(data.stock)) return showToast('ចំនួន IMEI ត្រូវតែស្មើចំនួនស្តុក / IMEI count must match stock quantity.');
    if (imeis.some(serial => serialInUse(serial, data.id))) return showToast('IMEI/Serial នេះមានរួចហើយ / Serial already exists.');
    const product = { ...(existing || {}), id: existing?.id || uid('p'), name: data.name.trim(), sku: data.sku.trim(), category: data.category, cost: Number(data.cost), price: Number(data.price), stock: Number(data.stock || 0), lowStock: Number(data.lowStock || 0), warrantyMonths: Number(data.warrantyMonths || 0), imeis, icon: data.category === 'ទូរស័ព្ទ' ? '📱' : '📦' };
    if (existing) state.products[state.products.indexOf(existing)] = product;
    else state.products.push(product);
    const stockDelta = product.stock - Number(existing?.stock || 0);
    if (stockDelta) state.stockLogs.push({ date: new Date().toISOString(), productId: product.id, productName: product.name, qty: stockDelta, cost: product.cost, note: existing ? 'កែសម្រួលស្តុក / inventory edit' : 'ស្តុកដំបូង / initial stock', user: currentUser().name });
    audit(existing ? 'product-edit' : 'product-add', `${product.sku} stock ${stockDelta}`);
    persist(); closeModal(); render(); showToast('បានបន្ថែមផលិតផលថ្មី។');
  } else if (formId === 'customer-form') {
    const data = Object.fromEntries(new FormData(form));
    if (!validPhone(data.phone)) return showToast('លេខទូរស័ព្ទមិនត្រឹមត្រូវ / Enter a valid Cambodian or international phone.');
    data.name = data.name.trim(); data.phone = data.phone.trim();
    const customer = { id: uid('c'), name: data.name.trim(), phone: data.phone.trim(), email: data.email.trim(), points: 0, joined: dateKey() };
    state.customers.push(customer);
    if (form.dataset.quick === 'true') window.saleCustomer = customer.id;
    persist(); closeModal(); render(); showToast('បានបន្ថែមអតិថិជនថ្មី។');
  } else if (formId === 'stock-form') {
    const product = state.products.find(item => item.id === form.dataset.id);
    const data = Object.fromEntries(new FormData(form));
    const qty = Number(data.qty);
    if (!product || !Number.isInteger(qty) || qty <= 0) return showToast('សូមបញ្ចូលចំនួននាំចូលជាចំនួនគត់ធំជាងសូន្យ។');
    const imeis = String(data.imeis || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if ((product.imeis?.length || imeis.length) && imeis.length !== qty) return showToast('សូមបញ្ចូល IMEI/Serial មួយសម្រាប់ទំនិញនីមួយៗ / Provide one serial per tracked item.');
    if (new Set(imeis.map(value => value.toLowerCase())).size !== imeis.length || imeis.some(value => !validIMEI(value))) return showToast('IMEI/Serial មិនត្រឹមត្រូវ ឬស្ទួន / Invalid or duplicate serial.');
    if (imeis.some(serial => serialInUse(serial))) return showToast('IMEI/Serial នេះមានរួចហើយ / Serial already exists.');
    product.stock += qty;
    product.imeis ||= [];
    product.imeis.push(...imeis);
    product.cost = Number(data.cost);
    state.stockLogs.push({ date: new Date().toISOString(), productId: product.id, productName: product.name, qty, cost: product.cost, note: data.note.trim(), user: currentUser().name });
    audit('stock-in', `${product.sku} +${qty}`);
    persist(); closeModal(); render(); showToast(`បានបន្ថែមស្តុក ${qty} គ្រឿង។`);
  } else if (formId === 'user-form') {
    if (!isAdmin()) return showToast('ត្រូវការសិទ្ធិ Admin។');
    const data = Object.fromEntries(new FormData(form));
    if (state.users.some(user => user.username.toLowerCase() === data.username.trim().toLowerCase())) return showToast('ឈ្មោះចូលនេះមានរួចហើយ។');
    state.users.push({ id: uid('u'), name: data.name.trim(), username: data.username.trim(), role: data.role });
    persist(); closeModal(); render(); showToast('បានបង្កើតគណនីអ្នកប្រើប្រាស់។');
  } else if (formId === 'settings-form') {
    if (!isAdmin()) return showToast('ត្រូវការសិទ្ធិ Admin។');
    const data = Object.fromEntries(new FormData(form));
    if (data.adminPin.length < 4) return showToast('លេខកូដ Admin ត្រូវមានយ៉ាងតិច ៤ ខ្ទង់។');
    state.settings = { ...state.settings, ...data };
    persist(); render(); showToast('បានរក្សាទុកការកំណត់ហាង។');
  } else if (formId === 'ledger-form') {
    const data = Object.fromEntries(new FormData(form));
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !data.description.trim()) return showToast('សូមបញ្ចូលចំនួន និងការពិពណ៌នាត្រឹមត្រូវ / Enter a valid amount and description.');
    const entry = { id: uid('fin'), date: new Date(`${data.date}T12:00:00`).toISOString(), createdAt: new Date().toISOString(), type: data.type, category: data.category, amount, currency: data.currency, usdAmount: data.currency === 'KHR' ? amount / EXCHANGE_RATE : amount, method: data.method, supplier: data.supplier.trim(), reference: data.reference.trim(), description: data.description.trim(), user: currentUser().name };
    state.ledger.unshift(entry);
    audit('finance-entry', `${entry.type} ${entry.amount} ${entry.currency}`);
    sessionStorage.removeItem('vira-pos-finance-draft-v1');
    persist(); render(); showToast('បានរក្សាទុកប្រតិបត្តិការហិរញ្ញវត្ថុ / Transaction saved.');
  }
});

document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'down-payment') window.saleDownPayment = Number(target.value || 0);
  else if (target.id === 'sale-search') { window.saleSearch = target.value.toLowerCase(); const position = target.selectionStart; render(); const input = document.getElementById('sale-search'); input.focus(); input.setSelectionRange(position, position); }
  else if (target.id === 'sale-discount') {
    window.saleDiscount = Number(target.value || 0);
    const value = target.value;
    render(); const next = document.getElementById('sale-discount'); next.focus(); next.value = value;
  } else if (target.id === 'inventory-search') {
    inventoryFilter = target.value;
    const position = target.selectionStart; render(); const input = document.getElementById('inventory-search'); input.focus(); input.setSelectionRange(position, position);
  } else if (target.id === 'invoice-search') {
    invoiceFilter = target.value;
    const position = target.selectionStart; render(); const input = document.getElementById('invoice-search'); input.focus(); input.setSelectionRange(position, position);
  } else if (target.id === 'customer-search') {
    customerFilter = target.value;
    const position = target.selectionStart; render(); const input = document.getElementById('customer-search'); input.focus(); input.setSelectionRange(position, position);
  }
});
document.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'sale-customer') { window.saleCustomer = target.value; saveSaleDraft(); render(); }
  else if (target.id === 'payment-method') window.salePaymentMethod = target.value;
  else if (target.id === 'installment-months') window.saleMonths = target.value;
  else if (target.id === 'installment-rate-type') { window.saleRateType = target.value; saveSaleDraft(); }
  else if (target.id === 'installment-rate') { window.saleRate = Number(target.value || 0); saveSaleDraft(); }
  else if (target.id === 'service-fee') { window.saleServiceFee = Number(target.value || 0); saveSaleDraft(); }
  else if (target.id === 'admin-fee') { window.saleAdminFee = Number(target.value || 0); saveSaleDraft(); }
  else if (target.id === 'credit-down-payment') { window.creditDownPayment = Number(target.value || 0); saveSaleDraft(); }
  else if (target.id === 'credit-due-date') { window.creditDueDate = target.value; saveSaleDraft(); }
  else if (target.id === 'sale-imei') { window.saleIMEI = target.value.trim(); saveSaleDraft(); }
  else if (target.id === 'sale-national-id') { window.saleNationalId = target.value.trim(); saveSaleDraft(); }
  else if (target.id === 'sale-guarantor-name') { window.saleGuarantorName = target.value.trim(); saveSaleDraft(); }
  else if (target.id === 'sale-guarantor-phone') { window.saleGuarantorPhone = target.value.trim(); saveSaleDraft(); }
  else if (target.id === 'settings-language') { state.settings.language = target.value; persist(); render(); }
  else if (target.id === 'report-period') { reportPeriod = target.value; render(); }
  else if (target.id === 'inventory-filter') { inventoryStatus = target.value; render(); }
  else if (target.id === 'invoice-status-filter') { invoiceStatus = target.value; render(); }
});
document.getElementById('language-toggle').addEventListener('click', () => {
  const modes = ['dual', 'km', 'en'];
  const current = modes.indexOf(state.settings.language || 'dual');
  state.settings.language = modes[(current + 1) % modes.length];
  persist(); render();
});
document.getElementById('theme-toggle').addEventListener('click', () => {
  state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
  persist(); updateLanguageButton();
});
document.getElementById('profile-button').addEventListener('click', () => {
  const choices = state.users.map((user, index) => `${index + 1}. ${user.name} (${roleName(user.role)})`).join('\n');
  const choice = prompt(`ប្តូរគណនីអ្នកប្រើប្រាស់៖\n${choices}\n\nបញ្ចូលលេខរៀងគណនី៖`);
  if (choice === null || !choice.trim()) return;
  const user = state.users[Number(choice) - 1];
  if (!user) return showToast('មិនមានគណនីតាមលេខរៀងនោះទេ។');
  if (user.role === 'admin' && currentUser().role !== 'admin') {
    const pin = prompt('បញ្ចូលលេខកូដ Admin ដើម្បីប្តូរទៅគណនីអ្នកគ្រប់គ្រង៖');
    if (pin !== state.settings.adminPin) return showToast('លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ។');
  }
  state.currentUser = user.id; persist(); render();
});
document.getElementById('mobile-menu').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try {
    const parsed = JSON.parse(event.newValue);
    state = { ...structuredClone(initialState), ...parsed, settings: { ...initialState.settings, ...(parsed.settings || {}) } };
    updateSidebarBadges(); render();
  } catch (error) {
    console.error('Unable to synchronize POS data from another tab.', error);
    showToast('មិនអាចធ្វើសមកាលកម្មទិន្នន័យពីផ្ទាំងផ្សេងបានទេ / Cross-tab sync failed.');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && modalRoot.innerHTML) closeModal();
  if (event.key === 'F2') { event.preventDefault(); navigate('sales'); document.getElementById('sale-search')?.focus(); }
});
window.addEventListener('afterprint', () => {
  document.body.classList.remove('print-a4', 'print-a5', 'print-thermal', 'print-thermal-58');
});

document.getElementById('current-date').textContent = displayDate(new Date());
document.getElementById('current-year').textContent = new Date().getFullYear();
restoreSaleDraft();
updateSidebarBadges();
render();
