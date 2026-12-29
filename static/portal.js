// Browser build of the PTCA practice portal for Cloudflare Workers static assets.
// Everything is practice data kept in this browser's localStorage; no real filing or payment happens.
import { ACADEMY, COURSES, MENTORS } from './modules/academy.js';
import { CASES, NEWS, HELP } from './modules/portal-content.js';
import { TAXPAYERS, EXEMPTIONS, NOTICES, MALOOMAT } from './modules/practice-data.js';
import { home } from './modules/home.js';
import { coursesMenu, coursesPage, registerForm, GENDERS, PROVINCES } from './modules/views.js';
import { computeReturn, FIELDS, invoiceTax, RATES, num } from './tax.js';

const KEY = 'ptca-portal-v1', SID = 'ptca-sid';
const blank = () => ({ users: [], sessions: [], returns: [], invoices: [], challans: [] });
const load = () => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return blank(); } };
let db = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(db));

// Small synchronous SHA-256 so the browser build needs no bundler or secure-context API.
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
const rotr = (x, n) => (x >>> n) | (x << (32 - n));
function sha(text) {
  const bytes = new TextEncoder().encode(text), bit = bytes.length * 8;
  const pad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  pad.set(bytes); pad[bytes.length] = 0x80;
  const view = new DataView(pad.buffer);
  view.setUint32(pad.length - 8, Math.floor(bit / 0x100000000));
  view.setUint32(pad.length - 4, bit >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  for (let off = 0; off < pad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      w[i] = (w[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + s0 + maj) >>> 0;
    }
    for (const [i, v] of [a, b, c, d, e, f, g, hh].entries()) h[i] = (h[i] + v) >>> 0;
  }
  return [...h].map(x => x.toString(16).padStart(8, '0')).join('');
}
const hex = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const rand = (lo, hi) => lo + (crypto.getRandomValues(new Uint32Array(1))[0] % (hi - lo));
const nextId = list => list.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = n => Math.round(n).toLocaleString('en-PK');
const ref = p => `${p}-${rand(1e4, 1e5)}-${rand(1e4, 1e5)}`;
const hash = (p, salt = hex(16)) => salt + ':' + sha(salt + ':' + p);
const matches = (p, h) => !!h && sha(h.split(':')[0] + ':' + p) === h.split(':')[1];
const today = () => new Date().toISOString().slice(0, 10);
const opts = (list, sel) => list.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('');
const inp = (name, label, extra = '', value = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const money = (name, label, v = {}) => inp(name, label, 'inputmode="decimal" placeholder="0"', v[name] || '');
const err = m => m ? `<p class="error" role="alert">${esc(m)}</p>` : '';
const safeNext = s => /^\/[a-z-]+$/.test(s || '') ? s : '/dashboard';

const sid = () => localStorage.getItem(SID) || '';
function currentUser() {
  const token = sid();
  if (!token) return null;
  const s = db.sessions.find(x => x.token === sha(token) && x.expires > Date.now());
  return s && db.users.find(u => u.id === s.user_id) || null;
}
const ctx = () => ({ user: currentUser(), url: new URL(location.href) });

const HEADS = ['Sales tax', 'Income tax', 'Sales tax withholding', 'Tax on immovable property', 'Federal excise', 'CVT on motor vehicle', 'CVT on foreign assets (movable)', 'CVT on foreign assets (immovable)', 'Withholding tax'];
const GUIDES = [
  ['Salary', 'Start from the annual salary certificate. Enter basic pay and allowances separately, then the exempt part. Tax your employer already deducted belongs under tax paid, not under deductions.'],
  ['Rent', 'Enter the full rent for the year. The lab takes off one-fifth for repairs, so do not include repairs again in other costs.'],
  ['Business', 'Net sales less purchases and running expenses gives the result for the year. If it is a loss, this lab shows it but does not set it against other income.'],
  ['Wealth statement', 'The change in what you own must equal what came in less what went out. A gap usually means a missed inflow, forgotten household spending or an asset entered at the wrong value.'],
  ['Sales tax', 'Record each sale and purchase as an invoice, with the full eight-digit HS code. This portal does not record the unit of measure (UOM). Output tax on sales less input tax on purchases gives the month’s payable amount, or a carry-forward if input is higher.'],
  ['Challan', 'Create a challan for the right head and period, mark it paid, then look up its reference on the Verify page. No real money moves.']];

const side = (label, items) => `<nav class="side" aria-label="${label}">${items.map(([h, t, on]) => `<a href="${h}"${on ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const summary = `<aside class="card sum sticky"><h2>Your calculation</h2><dl><dt>Salary</dt><dd data-out="salary">0</dd><dt>Property</dt><dd data-out="property">0</dd><dt>Business</dt><dd data-out="businessResult">0</dd><dt>Taxable income</dt><dd data-out="taxable">0</dd><dt>Surcharge</dt><dd data-out="surcharge">0</dd><dt>Tax for the year</dt><dd class="big" data-out="tax">0</dd><dt>Already paid</dt><dd data-out="paid">0</dd><dt>Balance (minus = refund)</dt><dd class="big" data-out="balance">0</dd></dl><p data-out="basis"></p>`;

function page(c, title, body) {
  const links = c.user ? [['/', 'Home'], ['/dashboard', 'Dashboard'], ['/return', 'Income Tax'], ['/invoices', 'Invoices'], ['/sales-tax', 'Sales Tax'], ['/payments', 'e-Payments'], ['/maloomat', 'Maloomat'], ['/verify', 'Verifications'], ['/courses', 'Courses'], ['/help', 'Help']]
    : [['/', 'Home'], ['/#verifications', 'Verifications'], ['/#e-payments', 'e-Payments'], ['/#tax-asaan', 'Tax Asaan'], ['/#maloomat', 'Maloomat'], ['/guides', 'Guides'], ['/whats-new', 'What’s New'], ['/help', 'Help'], ['/courses', 'Courses'], ['/contact', 'Contact Us'], ['/login', 'Log in']];
  const flash = c.url.searchParams.get('done') ? '<p class="flash" role="status">Saved.</p>' : '';
  document.title = `${esc(title)} | PTCA Practice Portal`;
  document.body.classList.toggle('home', c.url.pathname === '/');
  document.getElementById('app').innerHTML = `<div class="notice"><div class="wrap">Practice only. Not a government site, and nothing here is filed or paid. Use made-up figures.</div></div>
<header><div class="wrap bar"><a class="brand" href="/"><img src="/logo.png" alt="" width="66" height="56"><span>PTCA Practice Portal<small>${ACADEMY.name}</small></span></a><button class="menu ghost" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav" aria-label="Main">${links.map(([h, t]) => h === '/courses' ? coursesMenu(c.url.pathname === h) : `<a href="${h}"${c.url.pathname === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}${c.user ? '<form method="post" action="/logout"><button class="quiet">Log out</button></form>' : ''}</nav></div></header>
<main>${c.url.pathname === '/' ? body : `<div class="wrap inner">${flash}${body}</div>`}</main><footer><div class="wrap foot"><div><img src="/logo.png" alt="" width="104" height="88"><p><strong>${ACADEMY.name}</strong><br>${ACADEMY.address}</p></div>${[['Practise', [['/return', 'Income tax return'], ['/invoices', 'Invoices'], ['/sales-tax', 'Sales tax'], ['/payments', 'e-Payments'], ['/verify', 'Verifications'], ['/maloomat', 'Maloomat'], ['/cases', 'Practice cases']]], ['Learn', [['/guides', 'Guides'], ['/help', 'Help'], ['/whats-new', 'What’s new'], ['/courses', 'Courses'], ['/mentors', 'Mentors']]], ['PTCA', [['/admissions', 'Admissions'], ['/contact', 'Contact'], [ACADEMY.site, 'Main website'], [ACADEMY.lms, 'Student LMS'], ['/privacy', 'Privacy']]]].map(([t, l]) => `<div><h2>${t}</h2>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>`).join('')}<div><h2>Talk to us</h2><a href="tel:${ACADEMY.tel}">${ACADEMY.phone}</a><a href="${ACADEMY.whatsapp}">WhatsApp</a><a href="mailto:${ACADEMY.email}">${ACADEMY.email}</a></div></div></footer>`;
}

function go(to, replace = false) {
  (replace ? history.replaceState : history.pushState)(null, '', to);
  render();
  const hash = new URL(to, location.href).hash.slice(1);
  if (hash) requestAnimationFrame(() => {
    const el = document.getElementById(decodeURIComponent(hash));
    if (el?.tagName === 'DETAILS') el.open = true;
    el?.scrollIntoView();
  });
}

function signIn(id, to = '/dashboard') {
  const token = hex(32);
  db.sessions = db.sessions.filter(x => x.expires > Date.now());
  db.sessions.push({ token: sha(token), user_id: id, expires: Date.now() + 6048e5 });
  localStorage.setItem(SID, token);
  save();
  go(to, true);
}

const VERIFY = {
  'atl-income': ['Active Taxpayer List (Income Tax)', 'Check a practice taxpayer’s income tax status', 'PTCA-1001', t => t.income],
  'atl-ajk': ['Active Taxpayer List (AJK)', 'Check a practice taxpayer’s AJK status', 'PTCA-1004', t => t.ajk],
  'atl-files': ['Active Taxpayer Lists - Downloads', 'Get the full practice list'],
  'atl-sales': ['Active Taxpayer List (Sales Tax)', 'Check a practice taxpayer’s sales tax status', 'PTCA-1001', t => t.sales],
  profile: ['Taxpayer Profile Inquiry', 'See a practice taxpayer’s details', 'PTCA-1001', t => `${t.type}, ${t.city}`],
  blacklist: ['Blacklisted Taxpayer List (Sales Tax)', 'See if a practice taxpayer is blacklisted', 'PTCA-1002', t => t.blacklisted ? 'Blacklisted' : 'Not blacklisted'],
  exemption: ['Exemption Certificate', 'Check a practice certificate', 'EX-2026-001'],
  notice: ['Notices/Orders Verification', 'Check a practice notice', 'NT-2026-001'],
  cpr: ['Computerized Payment Receipt (CPR)', 'Check a challan you marked as paid', 'CH-12345-67890'],
  invoice: ['POS Invoice Verification', 'Check an invoice you recorded', 'S-001'],
  challan: ['Payment Slip (PSID) Verification', 'Check any practice challan, paid or unpaid', 'CH-12345-67890'],
  dnfbp: ['DNFBP Registration Status', 'Check a practice business’s registration', 'PTCA-1003', t => t.dnfbp],
  return: ['Income Tax Return', 'Check a return submitted in this portal', 'RT-12345-67890']
};
function lookup(c, type, q, by, date) {
  const found = (t, rows) => `<h3 class="ok">${t} found</h3><p>${rows.join('<br>')}</p>`, Q = q.toUpperCase(), pick = VERIFY[type][3];
  if (pick) { const t = TAXPAYERS.find(t => (by === 'name' ? t.name : t.reg).toUpperCase() === Q); return t && found('Taxpayer', [`<strong>${t.name}</strong>`, t.reg, `Result: <strong>${pick(t)}</strong>`, 'Checked for ' + date]); }
  if (type === 'exemption') { const x = EXEMPTIONS.find(x => x.no === Q); return x && found('Certificate', [x.no, x.to, x.about, 'Valid until ' + x.until]); }
  if (type === 'notice') { const x = NOTICES.find(x => x.no === Q); return x && found('Notice', [x.no, x.to, x.about, 'Issued ' + x.date]); }
  if (type === 'return') { const x = db.returns.find(x => x.ref === Q && x.submitted); return x && found('Return', ['Tax year ' + x.year, 'Submitted ' + x.submitted]); }
  if (type === 'invoice') return db.invoices.filter(i => c.user && i.user_id === c.user.id && i.number === q).map(x => found('Invoice', [`${esc(x.number)}, ${x.kind}, ${x.date}`, esc(x.party), `Rs ${rs(x.value)} plus Rs ${rs(invoiceTax(x.value, x.rate))} tax`])).join('');
  const x = db.challans.find(x => x.ref === Q);
  return x && (type === 'challan' || x.status !== 'Unpaid') && found(type === 'cpr' ? 'Receipt' : 'Challan', [`${x.head}, ${x.period}`, 'Rs ' + rs(x.amount), 'Status: ' + x.status]);
}
function verifyPanel(c, type, q = '') {
  const [title, about, hint, pick] = VERIFY[type], p = c.url.searchParams, by = p.get('by') === 'name' ? 'name' : 'reg', date = /^\d{4}-\d\d-\d\d$/.test(p.get('date') || '') ? p.get('date') : today();
  const locked = type === 'invoice' && !c.user, code = rand(1e5, 1e6);
  const form = type === 'atl-files' ? '<p><a class="btn" href="/atl.csv" download>Download list (CSV)</a></p>' : locked ? '<p>Log in to check your own invoices.</p><p><a class="btn" href="/login?next=/verify">Log in</a></p>'
    : `<form action="/verify"><input type="hidden" name="type" value="${type}"><div class="fields">${pick ? `<label>Parameter type<select name="by"><option value="reg">Registration no.</option><option value="name"${by === 'name' ? ' selected' : ''}>Business name</option></select></label>` : ''}${inp('ref', pick ? 'Registration no. or name' : type === 'invoice' ? 'Invoice number' : 'Reference', `required maxlength="80" placeholder="${hint}"`, q)}${pick ? inp('date', 'Date', 'type="date" required', date) : ''}</div><div class="fields captcha" data-captcha hidden><div><output>${code}</output><button type="button" class="quiet" data-new>New code</button></div><label>Captcha<input inputmode="numeric" autocomplete="off" placeholder="Type the code"></label></div><button>Verify</button></form>`;
  const out = q && !locked && type !== 'atl-files' ? lookup(c, type, q, by, date) || '<h3 class="warn">No match</h3><p>Check the number and the service you chose, then try again.</p>' : `<p>Fill in the form and choose <strong>Verify</strong>, or pick another service from the list.</p>${hint && !locked ? `<p>Example: ${hint}</p>` : ''}`;
  return `<div class="verify" data-verify><nav aria-label="Verification services">${Object.entries(VERIFY).map(([k, v]) => `<a href="/verify?type=${k}"${k === type ? ' aria-current="true"' : ''}>${v[0]}</a>`).join('')}</nav><div class="vbody"><div><h2>${title}</h2><p class="muted">${about}. Practice records only, not FBR data.</p>${form}</div><div class="vout" role="status"><p class="word teal">Verification</p>${out}</div></div></div>`;
}

function loginPage(c, m, email = '') { page(c, 'Log in', `<div class="narrow card"><h1>Log in</h1>${err(m)}<form method="post">${inp('email', 'Email', 'type="email" required autocomplete="email"', email)}${inp('password', 'Password', 'type="password" required autocomplete="current-password"')}<button>Log in</button></form><p><a href="/forgot">Forgot your password?</a></p><p>New here? <a href="/register">Create a student account</a></p></div>`, m ? 401 : 200); }
const resetUser = t => /^[a-f0-9]{64}$/.test(t || '') && db.users.find(u => u.resetToken === t && u.resetExpires > Date.now());
function resetPage(c, token, m) {
  if (!resetUser(token)) return page(c, 'Reset link', '<div class="narrow card"><h1>This link no longer works</h1><p>Reset links work once and last one hour.</p><a class="btn" href="/forgot">Ask for a new link</a></div>');
  page(c, 'New password', `<div class="narrow card"><h1>Choose a new password</h1>${err(m)}<form method="post" action="/reset"><input type="hidden" name="token" value="${token}">${inp('password', 'New password, at least 8 characters', 'type="password" required minlength="8" maxlength="200" autocomplete="new-password"')}${inp('confirm', 'Type it again', 'type="password" required maxlength="200" autocomplete="new-password"')}<button>Save new password</button></form></div>`);
}
function registerPage(c, m, b = { course: c.url.searchParams.get('course') }, step = 0) { page(c, 'New registration', registerForm({ inp, esc, error: err(m), b, step })); }
function returnPage(c, m, draft) {
  const user = c.user, row = db.returns.find(x => x.user_id === user.id && x.year === RATES.year), locked = !!row?.submitted, sample = !locked && draft?.story ? draft : null, v = sample ? sample.data : draft && !draft.story ? draft : row ? JSON.parse(row.data) : {};
  const sec = (t, fs) => `<fieldset class="card" ${locked ? 'disabled' : ''}><legend><h2>${t}</h2></legend><div class="fields">${fs.map(([k, l]) => money(k, l, v)).join('')}</div></fieldset>`;
  let r = computeReturn(v);
  const out = locked ? summary.replace(/(<(?:dd|p)[^>]*data-out="(\w+)"[^>]*>)[^<]*/g, (_, a, k) => a + (k === 'basis' ? (r.salaried ? 'Salaried slabs' : 'Business and other slabs') : rs(r[k]))) : summary;
  page(c, 'Income tax return', `<h1>Income tax return ${RATES.year}</h1>${err(m)}${sample ? `<div class="card"><h2>${sample.title}</h2><p>${sample.story}</p><p class="muted">Saving replaces your current draft.</p></div>` : locked && draft ? err('Reopen your submitted return before loading a case.') : ''}${locked ? `<p class="flash">Submitted for practice on ${row.submitted}. Reference ${row.ref}</p>` : ''}<form method="post" action="/return" class="split" ${locked ? '' : 'data-return'}><div>
${sec('Salary', [['salary', 'Basic salary'], ['allowances', 'Allowances and bonus'], ['exempt', 'Exempt part']])}${sec('Property', [['rent', 'Rent for the year'], ['rentCosts', 'Other rental costs']])}${sec('Business', [['sales', 'Net sales'], ['purchases', 'Purchases'], ['expenses', 'Running expenses']])}${sec('Deductions and tax paid', [['zakat', 'Zakat paid'], ['withheld', 'Tax deducted at source'], ['advance', 'Advance tax paid']])}${sec('Wealth statement', [['openingWealth', 'Net assets, start of year'], ['closingWealth', 'Net assets, end of year'], ['otherInflows', 'Gifts received and other inflows'], ['householdCosts', 'Household spending'], ['gifts', 'Gifts given and other outflows']])}
</div>${out}<p data-wealth></p>${locked ? '<button name="action" value="reopen">Reopen and practise again</button>' : '<button name="action" value="save">Save draft</button> <button class="quiet" style="color:#fff" name="action" value="submit">Submit for practice</button>'}</aside></form>`);
}
function checkInvoice(b) {
  const x = { kind: b.kind === 'purchase' ? 'purchase' : b.kind === 'sale' ? 'sale' : '', number: (b.number || '').trim().slice(0, 40), date: (b.date || '').trim(), party: (b.party || '').trim().slice(0, 80), hs: (b.hs || '').replace(/\D/g, ''), value: num(b.value), rate: Number(b.rate) };
  const d = new Date(x.date + 'T00:00:00Z');
  const e = !x.kind ? 'type must be sale or purchase' : !x.number ? 'invoice number is missing' : !/^\d{4}-\d\d-\d\d$/.test(x.date) || isNaN(d) || d.toISOString().slice(0, 10) !== x.date ? 'date must be a real date, YYYY-MM-DD' : !x.party ? 'party name is missing' : x.hs.length !== 8 ? 'HS code needs 8 digits' : !x.value ? 'value must be above zero' : !(b.rate !== '' && x.rate >= 0 && x.rate <= 100) ? 'rate must be 0 to 100' : '';
  return [x, e];
}
function invoicesPage(c, m, b = {}) {
  const list = db.invoices.filter(i => i.user_id === c.user.id).sort((a, z) => z.date.localeCompare(a.date) || z.id - a.id);
  page(c, 'Invoices', `<h1>Invoices</h1>${err(m)}<div class="split"><form class="card" method="post" data-invoice><h2>Add an invoice</h2><div class="fields"><label>Type<select name="kind">${opts(['sale', 'purchase'], b.kind)}</select></label>${inp('number', 'Invoice number', 'required maxlength="40"', b.number)}${inp('date', 'Date', 'type="date" required', b.date || today())}${inp('party', 'Buyer or supplier', 'required maxlength="80"', b.party)}${inp('hs', 'HS code, 8 digits', 'required placeholder="0000.0000"', b.hs)}${inp('value', 'Value before tax', 'required inputmode="decimal"', b.value)}${inp('rate', 'Tax rate %', 'type="number" min="0" max="100" step="0.1" required', b.rate ?? 18)}</div><p>Sales tax: <strong>Rs <span data-tax>0</span></strong></p><button>Add invoice</button></form>
<form class="card" method="post" action="/invoices/import"><h2>Import from CSV</h2><p class="muted">Every row is checked first. If one fails, none are added. <a href="/template.csv" download>Get the template</a></p><label>Choose file<input id="csvfile" type="file" accept=".csv,text/csv"></label><label>Or paste rows<textarea id="csv" name="csv" rows="5" required>${esc(b.csv)}</textarea></label><button>Check and import</button></form></div>
<div class="card scroll"><h2>Recorded invoices</h2>${list.length ? `<table><tr><th>Type</th><th>Number</th><th>Date</th><th>Party</th><th>HS code</th><th class="n">Value</th><th class="n">Tax</th><th></th></tr>${list.map(i => `<tr><td>${i.kind}</td><td>${esc(i.number)}</td><td>${i.date}</td><td>${esc(i.party)}</td><td>${i.hs.slice(0, 4)}.${i.hs.slice(4)}</td><td class="n">${rs(i.value)}</td><td class="n">${rs(invoiceTax(i.value, i.rate))}</td><td><form method="post" action="/invoices/delete"><button class="quiet" name="id" value="${i.id}" aria-label="Delete invoice ${esc(i.number)}">Delete</button></form></td></tr>`).join('')}</table>` : '<p class="muted">No invoices yet. Add one above to start your sales tax month.</p>'}</div>`, m ? 400 : 200);
}

const open = {
  'GET /': c => page(c, 'Practise Pakistani tax returns', home({ user: c.user, esc, inp, heads: HEADS, verify: verifyPanel(c, 'atl-income') })),
  'GET /cases': c => page(c, 'Practice cases', `<h1>Practice cases</h1><p class="lead">Load a made-up taxpayer, finish the missing parts and submit. Your saved draft stays as it is until you press Save or Submit.</p><div class="grid">${CASES.map((x, i) => `<div class="card"><p class="tag">${x.level}</p><h2>${x.title}</h2><p>${x.story}</p><a class="btn" href="/return?case=${i + 1}">Load this case</a></div>`).join('')}</div>`),
  'GET /whats-new': c => page(c, 'What’s new', `<h1>What’s new</h1>${NEWS.map(([t, d]) => `<div class="card"><h2>${t}</h2><p>${d}</p></div>`).join('')}`),
  'GET /help': c => page(c, 'Help', `<h1>Help</h1><div class="card">${HELP.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><p>Still stuck? <a href="/contact">Contact PTCA</a></p>`),
  'GET /login': c => loginPage(c),
  'GET /forgot': c => page(c, 'Forgot password', `<div class="narrow card"><h1>Forgot your password?</h1><p>Enter your account email, then message PTCA. After confirming it’s you, they will send a link to set a new password.</p><form method="post">${inp('email', 'Email', 'type="email" required maxlength="120" autocomplete="email"')}<button>Request a reset</button></form></div>`),
  'POST /forgot': c => {
    const u = db.users.find(x => x.email === (c.body.email || '').trim().toLowerCase());
    const link = u ? (u.resetToken = hex(32), u.resetExpires = Date.now() + 36e5, save(), `<p class="flash">Practice reset link: <a href="/reset?token=${u.resetToken}">Set a new password</a></p>`) : '';
    page(c, 'Request received', `<div class="narrow card" role="status"><h1>Now message PTCA</h1><p>If that email has an account, your request is on the list. Message PTCA so they can confirm it’s you and send your link.</p>${link}<a class="btn" href="${ACADEMY.whatsapp}?text=${encodeURIComponent('Hello PTCA, I need to reset my practice portal password.')}">Open WhatsApp</a></div>`);
  },
  'GET /reset': c => resetPage(c, c.url.searchParams.get('token')),
  'POST /reset': c => {
    const { token, password: p = '', confirm } = c.body, u = resetUser(token);
    if (!u) return resetPage(c, token);
    if (p.length < 8 || p.length > 200) return resetPage(c, token, 'Use a password of 8 to 200 characters.');
    if (p !== confirm) return resetPage(c, token, 'The two passwords don’t match.');
    u.pass = hash(p); delete u.resetToken; delete u.resetExpires;
    db.sessions = db.sessions.filter(x => x.user_id !== u.id);
    save();
    signIn(u.id);
  },
  'GET /register': c => registerPage(c),
  'GET /guides': c => page(c, 'Guides', `<h1>Guides</h1><p class="lead">Short notes for each part of the lab.</p><div class="card">${GUIDES.map(([t, d], i) => `<details id="${t.toLowerCase().replaceAll(' ', '-')}"${i ? '' : ' open'}><summary>${t}</summary><p>${d}</p></details>`).join('')}</div>`),
  'GET /courses': c => page(c, 'Courses', coursesPage()),
  'GET /mentors': c => page(c, 'Mentors', `<h1>Mentors</h1><p class="lead">The people who teach at ${ACADEMY.short}.</p><div class="grid">${MENTORS.map(([n, r, y, f, slug]) => `<div class="card"><h2>${esc(n)}</h2><p><strong>${esc(r)}</strong></p><p>${y} of experience</p><p class="muted">${esc(f)}</p><a href="${ACADEMY.site}mentors/${slug}/">Full profile</a></div>`).join('')}</div>`),
  'GET /admissions': c => page(c, 'Admissions', `<h1>Admissions</h1><p class="lead">How to join a ${ACADEMY.short} batch.</p><ol class="card steps"><li><strong>Ask.</strong> Tell admissions which course you want, your city, and whether you prefer physical, online or hybrid classes.</li><li><strong>Confirm.</strong> They call you with the fee, batch dates, timings and required documents.</li><li><strong>Register.</strong> Complete the form and pay the fee as advised.</li><li><strong>Begin.</strong> Attend your first class.</li></ol><p><a class="btn" href="${ACADEMY.enroll}">Enrol on the PTCA site</a> <a class="btn ghost" href="${ACADEMY.whatsapp}">WhatsApp admissions</a></p>`),
  'GET /contact': c => page(c, 'Contact', `<h1>Contact PTCA</h1><div class="grid"><div class="card"><h2>Visit</h2><address>${ACADEMY.address}</address><p><a class="btn" href="${esc(ACADEMY.map)}">Get directions</a></p></div><div class="card"><h2>Call or WhatsApp</h2><p><a href="tel:${ACADEMY.tel}">${ACADEMY.phone}</a></p><p><a class="btn" href="${ACADEMY.whatsapp}">Open WhatsApp</a></p></div><div class="card"><h2>Email</h2><p><a href="mailto:${ACADEMY.email}">${ACADEMY.email}</a></p><p>${ACADEMY.social.map(([n, u]) => `<a href="${u}">${n}</a>`).join(' · ')}</p></div></div>`),
  'GET /privacy': c => page(c, 'Privacy', '<h1>Privacy</h1><p class="lead">The browser build of this practice portal stores your name, email, a hashed password and the practice figures you enter in this browser’s local storage. If you fill them in, it also stores your gender, date of birth, course, batch, address and mobile number. We don’t ask for your CNIC. Do not enter real tax details. Clearing your browser data removes everything.</p>'),
  'GET /verify': c => {
    const p = c.url.searchParams, q = (p.get('ref') || '').trim(), t = p.get('type') || '';
    page(c, 'Verifications', `<h1>Online Verifications</h1>${verifyPanel(c, Object.hasOwn(VERIFY, t) ? t : q ? 'challan' : 'atl-income', q)}`);
  },
  'POST /register': c => {
    const b = c.body, name = (b.name || '').trim().slice(0, 80), email = (b.email || '').trim().toLowerCase().slice(0, 120), p = b.password || '';
    if (!name) return registerPage(c, 'Enter your full name.', b);
    if (!/^\S+@\S+\.\S+$/.test(email)) return registerPage(c, 'Enter a valid email.', b, 2);
    const phone = (b.phone || '').trim(), dob = b.dob || '';
    if (dob && !(/^\d{4}-\d\d-\d\d$/.test(dob) && !isNaN(new Date(dob)) && dob >= '1920-01-01' && dob < today())) return registerPage(c, 'Enter a real date of birth, or leave it blank.', b);
    if (phone && !/^[+0-9 -]{7,20}$/.test(phone)) return registerPage(c, 'Enter a valid mobile number, or leave it blank.', b, 2);
    if (p.length < 8 || p.length > 200) return registerPage(c, 'Use a password of 8 to 200 characters.', b, 3);
    if (b.confirm !== undefined && b.confirm !== p) return registerPage(c, 'The two passwords don’t match.', b, 3);
    if (db.users.some(u => u.email === email)) return registerPage(c, 'That email already has an account. Log in instead.', b, 2);
    const one = (list, v) => list.includes(v) ? v : '', profile = JSON.stringify({ gender: one(GENDERS, b.gender), dob, course: one(COURSES.map(x => x.slug), b.course), province: one(PROVINCES, b.province), city: (b.city || '').trim().slice(0, 60), address: (b.address || '').trim().slice(0, 160), phone });
    const u = { id: nextId(db.users), name, email, batch: (b.batch || '').trim().slice(0, 40), pass: hash(p), profile };
    db.users.push(u); save();
    signIn(u.id);
  },
  'POST /login': c => {
    const email = (c.body.email || '').trim().toLowerCase().slice(0, 120), u = db.users.find(x => x.email === email);
    if (!u || !matches((c.body.password || '').slice(0, 200), u.pass)) return loginPage(c, 'Email or password is wrong.', email);
    signIn(u.id, safeNext(c.url.searchParams.get('next')));
  }
};

const priv = {
  'POST /logout': c => { db.sessions = db.sessions.filter(x => x.token !== sha(sid())); localStorage.removeItem(SID); save(); go('/', true); },
  'GET /dashboard': c => {
    const u = c.user.id, r = db.returns.find(x => x.user_id === u && x.year === RATES.year), n = db.invoices.filter(x => x.user_id === u).length, p = db.challans.filter(x => x.user_id === u && x.status === 'Unpaid').length;
    const me = db.users.find(x => x.id === u), mine = COURSES.find(x => x.slug === JSON.parse(me.profile || '{}').course);
    page(c, 'Dashboard', `<h1>Salaam, ${esc(c.user.name)}</h1>${mine || me.batch ? `<p class="lead">${[mine?.title, me.batch && 'Batch ' + esc(me.batch)].filter(Boolean).join(' · ')}</p>` : ''}<div class="grid"><div class="card"><h2>Income tax ${RATES.year}</h2><p>${r?.submitted ? 'Submitted for practice' : r ? 'Draft saved' : 'Not started'}</p><a class="btn" href="/return">${r?.submitted ? 'View return' : r ? 'Continue' : 'Start return'}</a></div><div class="card"><h2>Invoices</h2><p>${n} recorded</p><a class="btn" href="/invoices">Open invoices</a></div><div class="card"><h2>Sales tax</h2><p>Worked out from your invoices</p><a class="btn" href="/sales-tax">See a month</a></div><div class="card"><h2>Payments</h2><p>${p} unpaid</p><a class="btn" href="/payments">Open payments</a></div></div>`);
  },
  'GET /maloomat': c => {
    const k = c.url.searchParams.get('show') || '', key = Object.hasOwn(MALOOMAT, k) ? k : 'properties', [t, cols, rows] = MALOOMAT[key];
    page(c, 'Maloomat', `<h1>Maloomat</h1><p class="lead">Made-up records to practise checking a client’s assets against the wealth statement.</p><div class="withside">${side('Record types', Object.entries(MALOOMAT).map(([k, v]) => ['/maloomat?show=' + k, v[0], k === key]))}<div class="card scroll"><h2>${t}</h2><table><tr>${cols.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></div></div>`);
  },
  'GET /return': c => returnPage(c, '', CASES[Number(c.url.searchParams.get('case')) - 1]),
  'POST /return': c => {
    const u = c.user.id;
    let row = db.returns.find(x => x.user_id === u && x.year === RATES.year);
    if (c.body.action === 'reopen') { if (row) { row.submitted = null; row.ref = null; save(); } return go('/return'); }
    if (row?.submitted) return go('/return');
    const v = Object.fromEntries(FIELDS.map(k => [k, num(c.body[k])]));
    if (row) row.data = JSON.stringify(v);
    else { row = { user_id: u, year: RATES.year, data: JSON.stringify(v), ref: null, submitted: null }; db.returns.push(row); }
    if (c.body.action === 'submit') {
      const r = computeReturn(v);
      if (!r.total) return returnPage(c, 'Draft saved. Enter some income before submitting.', v);
      if (r.unreconciled) return returnPage(c, `Draft saved, but wealth is unreconciled by Rs ${rs(r.unreconciled)}.`, v);
      row.ref = ref('RT'); row.submitted = today();
    }
    save();
    go('/return?done=1');
  },
  'GET /invoices': c => invoicesPage(c),
  'POST /invoices': c => {
    const [x, e] = checkInvoice(c.body); if (e) return invoicesPage(c, 'Not added: ' + e + '.', c.body);
    const uid = c.user.id;
    if (db.invoices.some(i => i.user_id === uid && i.kind === x.kind && i.number === x.number)) return invoicesPage(c, 'You already have that invoice number.', c.body);
    db.invoices.push({ id: nextId(db.invoices), user_id: uid, ...x }); save();
    go('/invoices?done=1');
  },
  'POST /invoices/import': c => {
    const lines = (c.body.csv || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), keys = ['kind', 'number', 'date', 'party', 'hs', 'value', 'rate'];
    if (/^"?kind/i.test(lines[0] || '')) lines.shift();
    if (!lines.length || lines.length > 1000) return invoicesPage(c, 'Import between 1 and 1,000 rows.', c.body);
    const uid = c.user.id, added = [];
    for (const [i, l] of lines.entries()) {
      const cells = [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1]?.replaceAll('""', '"') ?? m[2] ?? '').trim());
      let [x, e] = checkInvoice(Object.fromEntries(keys.map((k, j) => [k, k === 'kind' ? cells[j]?.toLowerCase() : cells[j] ?? ''])));
      if (!e && (db.invoices.some(v => v.user_id === uid && v.kind === x.kind && v.number === x.number) || added.some(v => v.kind === x.kind && v.number === x.number))) e = 'invoice number is already used';
      if (e) return invoicesPage(c, `Nothing imported. Row ${i + 1}: ${e}.`, c.body);
      added.push({ id: nextId([...db.invoices, ...added]), user_id: uid, ...x });
    }
    db.invoices.push(...added); save();
    go('/invoices?done=1');
  },
  'POST /invoices/delete': c => { db.invoices = db.invoices.filter(i => !(i.id === num(c.body.id) && i.user_id === c.user.id)); save(); go('/invoices'); },
  'GET /sales-tax': c => {
    const uid = c.user.id, q = c.url.searchParams.get('month'), all = db.invoices.filter(i => i.user_id === uid), last = all.reduce((a, i) => i.date > a ? i.date : a, '');
    const month = /^\d{4}-\d\d$/.test(q || '') ? q : (last || today()).slice(0, 7), list = all.filter(i => i.date.startsWith(month));
    const s = k => list.filter(i => i.kind === k).reduce((a, i) => [a[0] + i.value, a[1] + invoiceTax(i.value, i.rate), a[2] + 1], [0, 0, 0]), o = s('sale'), n = s('purchase'), net = o[1] - n[1];
    page(c, 'Sales tax', `<h1>Monthly sales tax</h1><form class="card">${inp('month', 'Month', 'type="month"', month)}<button>Show month</button></form><div class="card scroll"><table><tr><th></th><th class="n">Invoices</th><th class="n">Value</th><th class="n">Tax</th></tr><tr><td>Sales (output)</td><td class="n">${o[2]}</td><td class="n">${rs(o[0])}</td><td class="n">${rs(o[1])}</td></tr><tr><td>Purchases (input)</td><td class="n">${n[2]}</td><td class="n">${rs(n[0])}</td><td class="n">${rs(n[1])}</td></tr><tr><th colspan="3">${net >= 0 ? 'Payable' : 'Carry forward'}</th><th class="n">${rs(Math.abs(net))}</th></tr></table><p class="muted">Simplified: input tax is allowed in full, without the caps that can apply in a real return.</p>${net > 0 ? `<a class="btn" href="/payments?head=Sales+tax&period=${month}&amount=${Math.round(net)}">Create challan</a>` : ''}</div>`);
  },
  'GET /payments': c => payments(c),
  'POST /payments': c => {
    const { head, period } = c.body, amount = num(c.body.amount);
    if (!HEADS.includes(head) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period || '') || !amount) return payments(c, 'Choose a head and month, and enter an amount above zero.', c.body);
    db.challans.push({ id: nextId(db.challans), user_id: c.user.id, ref: ref('CH'), head, period, amount, status: 'Unpaid', created: today() }); save();
    go('/payments?done=1');
  },
  'POST /payments/pay': c => { const x = db.challans.find(x => x.id === num(c.body.id) && x.user_id === c.user.id); if (x) { x.status = 'Paid (practice)'; save(); } go('/payments'); }
};
function payments(c, m, b) {
  const q = b || Object.fromEntries(c.url.searchParams), list = db.challans.filter(x => x.user_id === c.user.id).sort((a, z) => z.id - a.id);
  const head = HEADS.includes(q.head) ? q.head : HEADS[0];
  page(c, 'e-Payments', `<h1>e-Payments</h1>${err(m)}<div class="withside">${side('Tax types', HEADS.map(h => ['/payments?head=' + encodeURIComponent(h), h, h === head]))}<form class="card" method="post" action="/payments"><h2>${head}: new practice challan</h2><input type="hidden" name="head" value="${head}"><div class="fields">${inp('period', 'Month', 'type="month" required', q.period || today().slice(0, 7))}${inp('amount', 'Amount', 'required inputmode="decimal"', q.amount)}</div><button>Create challan</button></form></div><div class="card scroll"><h2>Your challans</h2>${list.length ? `<table><tr><th>Reference</th><th>Head</th><th>Month</th><th class="n">Amount</th><th>Status</th><th></th></tr>${list.map(x => `<tr><td><a href="/verify?ref=${x.ref}">${x.ref}</a></td><td>${x.head}</td><td>${x.period}</td><td class="n">${rs(x.amount)}</td><td>${x.status}</td><td>${x.status === 'Unpaid' ? `<form method="post" action="/payments/pay"><button class="quiet" name="id" value="${x.id}">Mark as paid</button></form>` : ''}</td></tr>`).join('')}</table>` : '<p class="muted">No challans yet.</p>'}</div>`, m ? 400 : 200);
}

function render() {
  const c = ctx(), path = c.url.pathname, key = `GET ${path}`;
  if (open[key]) open[key](c);
  else if (priv[key]) { if (c.user) priv[key](c); else return go('/login?next=' + encodeURIComponent(path), true); }
  else page(c, 'Not found', '<h1>Page not found</h1><p><a href="/">Go to the home page</a></p>');
  wire();
}
function submit(action, body, url) {
  const c = ctx(), key = `POST ${action}`;
  c.body = body;
  if (open[key]) open[key](c);
  else if (priv[key]) { if (c.user) priv[key](c); else return go('/login?next=' + encodeURIComponent(url.pathname), true); }
  else page(c, 'Not found', '<h1>Page not found</h1><p><a href="/">Go to the home page</a></p>');
  wire();
}

// Client-side behaviours from public/app.js, re-wired when the page content changes.
let wired = null;
function wire() {
  const app = document.getElementById('app');
  if (wired === app) return;
  wired = app;
  const fmt = n => Math.round(n).toLocaleString('en-PK');
  const put = (root, r) => root.querySelectorAll('[data-out]').forEach(el => {
    const v = r[el.dataset.out];
    el.textContent = typeof v === 'number' ? fmt(v) : v;
  });
  document.querySelectorAll('form[data-return]').forEach(form => {
    const run = () => {
      const r = computeReturn(Object.fromEntries(new FormData(form)));
      put(form, { ...r, basis: r.salaried ? 'Salaried slabs' : 'Business and other slabs' });
      const w = form.querySelector('[data-wealth]');
      if (w) { w.textContent = r.unreconciled === 0 ? 'Wealth reconciles.' : `Unreconciled by Rs ${fmt(r.unreconciled)}. It must be zero before you submit.`; w.className = r.unreconciled === 0 ? 'ok' : 'warn'; }
    };
    form.addEventListener('input', run); run();
  });
  document.querySelectorAll('form[data-invoice]').forEach(form => {
    const run = () => form.querySelector('[data-tax]').textContent = fmt(invoiceTax(form.value.value, form.rate.value));
    form.addEventListener('input', run); run();
  });
  const file = document.querySelector('#csvfile');
  file?.addEventListener('change', async () => { if (file.files[0]) document.querySelector('#csv').value = await file.files[0].text(); });
  document.querySelector('.menu')?.addEventListener('click', e => {
    const on = document.querySelector('#nav').classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', on);
  });
  document.querySelector('[data-show]')?.addEventListener('change', e => { e.target.form.password.type = e.target.checked ? 'text' : 'password'; });
  document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', () => { document.querySelector('#nav').classList.remove('open'); document.querySelector('.menu').setAttribute('aria-expanded', false); }));
  for (const root of document.querySelectorAll('[data-verify] [data-captcha]')) {
    const code = root.querySelector('output'), input = root.querySelector('input');
    root.hidden = false; input.required = true;
    const check = () => input.setCustomValidity(!input.value || input.value.trim() === code.textContent ? '' : 'The code does not match.');
    input.addEventListener('input', check);
    root.querySelector('[data-new]').addEventListener('click', () => { code.textContent = rand(1e5, 1e6); input.value = ''; check(); input.focus(); });
  }
  const openGuide = () => { const d = location.hash && document.getElementById(location.hash.slice(1)); if (d?.tagName === 'DETAILS') d.open = true; };
  openGuide();
  document.querySelectorAll('[data-slider]').forEach(root => {
    const slides = [...root.querySelectorAll('.slide')], dots = [...root.querySelectorAll('[data-go]')], pause = root.querySelector('[data-pause]');
    let at = 0, timer, stopped = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = n => { at = n % slides.length; slides.forEach((x, i) => { x.classList.toggle('on', i === at); x.inert = i !== at; }); dots.forEach((x, i) => i === at ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')); };
    const run = () => { clearInterval(timer); if (!stopped) timer = setInterval(() => { if (!root.querySelector('.slide :focus-visible')) show(at + 1); }, 4000); pause.textContent = stopped ? 'Play' : 'Pause'; };
    dots.forEach((x, i) => x.addEventListener('click', () => { show(i); run(); }));
    pause.addEventListener('click', () => { stopped = !stopped; run(); });
    show(0); run();
  });
  const filter = document.querySelector('[data-filter]');
  if (filter) {
    const cards = [...document.querySelectorAll('.course')];
    const run = () => { const f = new FormData(filter), a = f.get('area'), m = f.get('mode'); let n = 0; cards.forEach(x => { const on = (!a || x.dataset.area === a) && (!m || x.dataset.mode.split(' ').includes(m)); x.hidden = !on; n += on; }); filter.querySelector('[data-count]').textContent = n ? `${n} of ${cards.length} courses` : 'No course matches. Try another class type.'; };
    filter.hidden = false; filter.addEventListener('change', run); run();
  }
  const wizard = document.querySelector('[data-wizard]');
  if (wizard) {
    const form = wizard.querySelector('form'), steps = [...form.querySelectorAll('[data-step]')], rail = [...wizard.querySelectorAll('.rail li')], back = form.querySelector('[data-back]'), next = form.querySelector('[data-next]'), last = steps.length - 1;
    let at = 0;
    const match = () => form.confirm.setCustomValidity(form.confirm.value && form.confirm.value !== form.password.value ? 'The two passwords do not match.' : '');
    form.password.addEventListener('input', match); form.confirm.addEventListener('input', match);
    const review = () => form.querySelector('[data-review]').replaceChildren(...['name', 'gender', 'dob', 'course', 'batch', 'province', 'city', 'address', 'email', 'phone'].flatMap(k => {
      const el = form.elements[k]; if (!el.value) return [];
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = el.closest('label').firstChild.textContent.replace(' (optional)', ''); dd.textContent = el.tagName === 'SELECT' ? el.selectedOptions[0].textContent : el.value; return [dt, dd];
    }));
    const show = (n, focus) => {
      at = n; if (n === last) review();
      steps.forEach((x, i) => { x.hidden = i !== n; });
      rail.forEach((x, i) => { x.className = i < n ? 'done' : ''; if (i === n) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); });
      back.hidden = !n; next.textContent = n === last ? 'Create account' : 'Next';
      if (focus) { form.querySelector('.error')?.remove(); steps[n].querySelector('h1').focus({ preventScroll: true }); wizard.scrollIntoView({ block: 'start' }); }
    };
    form.noValidate = true;
    form.addEventListener('submit', e => {
      const check = at === last ? steps : [steps[at]];
      for (const s of check) { const bad = [...s.querySelectorAll('input,select')].find(x => !x.checkValidity()); if (bad) { e.preventDefault(); if (at === last) show(steps.indexOf(s)); bad.reportValidity(); return; } }
      if (at !== last) { e.preventDefault(); show(at + 1, true); }
    });
    back.addEventListener('click', () => show(at - 1, true));
    show(Number(wizard.dataset.start) || 0);
  }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
  e.preventDefault();
  const url = new URL(a.href, location.href);
  go(url.pathname + url.search + url.hash);
});
document.addEventListener('submit', e => {
  const form = e.target, action = form.getAttribute('action') || location.pathname;
  if (!action.startsWith('/')) return;
  e.preventDefault();
  const url = new URL(action, location.href), data = new URLSearchParams(new FormData(form));
  const btn = e.submitter;
  if (btn?.name && !data.has(btn.name)) data.set(btn.name, btn.value ?? '');
  if ((form.getAttribute('method') || 'get').toLowerCase() === 'post') submit(url.pathname, Object.fromEntries(data), url);
  else go(url.pathname + (data.toString() ? '?' + data : ''));
});
document.addEventListener('click', e => {
  const drop = document.querySelector('.drop');
  if (drop && (!drop.contains(e.target) || e.target.closest('.mega a'))) drop.open = false;
});
document.addEventListener('keydown', e => {
  const drop = document.querySelector('.drop');
  if (e.key === 'Escape' && drop?.open) { drop.open = false; drop.querySelector('summary').focus(); }
});
addEventListener('hashchange', () => {
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target?.tagName === 'DETAILS') target.open = true;
  const filter = document.querySelector('[data-filter]');
  if (filter) { filter.reset(); filter.dispatchEvent(new Event('change')); }
  target?.scrollIntoView();
});
window.addEventListener('popstate', () => { db = load(); render(); });

db = load();
render();
if (location.hash) requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
