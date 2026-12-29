import http from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual, randomInt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { computeReturn, FIELDS, num, invoiceTax, RATES } from './public/tax.js';
import { ACADEMY, COURSES, MENTORS } from './academy.js';
import { RESET_SQL, sha } from './reset.js';
import { CASES, NEWS, HELP } from './portal-content.js';
import { TAXPAYERS, EXEMPTIONS, NOTICES, MALOOMAT } from './practice-data.js';
import { home } from './home.js';
import { coursesMenu, coursesPage, registerForm, GENDERS, PROVINCES } from './views.js';

const dir = import.meta.dirname, PORT = Number(process.env.PORT) || 4300, HOST = process.env.HOST || '127.0.0.1';
const dbPath = process.env.DB_PATH || dir + '/data/lab.db';
mkdirSync(dir + '/data', { recursive: true });
export const db = new DatabaseSync(dbPath, { timeout: 5000 });
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,batch TEXT,pass TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER REFERENCES users(id),expires INTEGER);
CREATE TABLE IF NOT EXISTS returns(user_id INTEGER REFERENCES users(id),year INTEGER,data TEXT,ref TEXT UNIQUE,submitted TEXT,PRIMARY KEY(user_id,year));
CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),kind TEXT,number TEXT,date TEXT,party TEXT,hs TEXT,value REAL,rate REAL,UNIQUE(user_id,kind,number));
CREATE TABLE IF NOT EXISTS challans(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),ref TEXT UNIQUE,head TEXT,period TEXT,amount REAL,status TEXT,created TEXT);`);
db.exec(RESET_SQL);
if (!db.prepare('PRAGMA table_info(users)').all().some(x => x.name === 'profile')) db.exec('ALTER TABLE users ADD COLUMN profile TEXT');
const get = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = n => Math.round(n).toLocaleString('en-PK');
const ref = p => `${p}-${randomInt(1e4, 1e5)}-${randomInt(1e4, 1e5)}`;
const hash = (p, salt = randomBytes(16).toString('hex')) => salt + ':' + scryptSync(p, salt, 64).toString('hex');
const matches = (p, h) => timingSafeEqual(Buffer.from(hash(p, h.split(':')[0])), Buffer.from(h));
const dummy = hash('unused');
const today = () => new Date().toISOString().slice(0, 10);
const opts = (list, sel) => list.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('');
const inp = (name, label, extra = '', value = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const money = (name, label, v = {}) => inp(name, label, 'inputmode="decimal" placeholder="0"', v[name] || '');

const HEADS = ['Sales tax', 'Income tax', 'Sales tax withholding', 'Tax on immovable property', 'Federal excise', 'CVT on motor vehicle', 'CVT on foreign assets (movable)', 'CVT on foreign assets (immovable)', 'Withholding tax'];
const GUIDES = [
  ['Salary', 'Start from the annual salary certificate. Enter basic pay and allowances separately, then the exempt part. Tax your employer already deducted belongs under tax paid, not under deductions.'],
  ['Rent', 'Enter the full rent for the year. The lab takes off one-fifth for repairs, so do not include repairs again in other costs.'],
  ['Business', 'Net sales less purchases and running expenses gives the result for the year. If it is a loss, this lab shows it but does not set it against other income.'],
  ['Wealth statement', 'The change in what you own must equal what came in less what went out. A gap usually means a missed inflow, forgotten household spending or an asset entered at the wrong value.'],
  ['Sales tax', 'Record each sale and purchase as an invoice, with the full eight-digit HS code. This portal does not record the unit of measure (UOM). Output tax on sales less input tax on purchases gives the month’s payable amount, or a carry-forward if input is higher.'],
  ['Challan', 'Create a challan for the right head and period, mark it paid, then look up its reference on the Verify page. No real money moves.']];


const side = (label, items) => `<nav class="side" aria-label="${label}">${items.map(([h, t, on]) => `<a href="${h}"${on ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;

function page(c, title, body, status = 200) {
  const links = c.user ? [['/', 'Home'], ['/dashboard', 'Dashboard'], ['/return', 'Income Tax'], ['/invoices', 'Invoices'], ['/sales-tax', 'Sales Tax'], ['/payments', 'e-Payments'], ['/maloomat', 'Maloomat'], ['/verify', 'Verifications'], ['/courses', 'Courses'], ['/help', 'Help']]
    : [['/', 'Home'], ['/#verifications', 'Verifications'], ['/#e-payments', 'e-Payments'], ['/#tax-asaan', 'Tax Asaan'], ['/#maloomat', 'Maloomat'], ['/guides', 'Guides'], ['/whats-new', 'What’s New'], ['/help', 'Help'], ['/courses', 'Courses'], ['/contact', 'Contact Us'], ['/login', 'Log in']];
  const flash = c.url.searchParams.get('done') ? '<p class="flash" role="status">Saved.</p>' : '';
  c.res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  c.res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | PTCA Practice Portal</title><link rel="icon" href="/logo.png"><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head><body${c.url.pathname === '/' ? ' class="home"' : ''}>
<div class="notice"><div class="wrap">Practice only. Not a government site, and nothing here is filed or paid. Use made-up figures.</div></div>
<header><div class="wrap bar"><a class="brand" href="/"><img src="/logo.png" alt="" width="66" height="56"><span>PTCA Practice Portal<small>${ACADEMY.name}</small></span></a><button class="menu ghost" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav" aria-label="Main">${links.map(([h, t]) => h === '/courses' ? coursesMenu(c.url.pathname === h) : `<a href="${h}"${c.url.pathname === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}${c.user ? '<form method="post" action="/logout"><button class="quiet">Log out</button></form>' : ''}</nav></div></header>
<main>${c.url.pathname === '/' ? body : `<div class="wrap inner">${flash}${body}</div>`}</main><footer><div class="wrap foot"><div><img src="/logo.png" alt="" width="104" height="88"><p><strong>${ACADEMY.name}</strong><br>${ACADEMY.address}</p></div>${[['Practise', [['/return', 'Income tax return'], ['/invoices', 'Invoices'], ['/sales-tax', 'Sales tax'], ['/payments', 'e-Payments'], ['/verify', 'Verifications'], ['/maloomat', 'Maloomat'], ['/cases', 'Practice cases']]], ['Learn', [['/guides', 'Guides'], ['/help', 'Help'], ['/whats-new', 'What’s new'], ['/courses', 'Courses'], ['/mentors', 'Mentors']]], ['PTCA', [['/admissions', 'Admissions'], ['/contact', 'Contact'], [ACADEMY.site, 'Main website'], [ACADEMY.lms, 'Student LMS'], ['/privacy', 'Privacy']]]].map(([t, l]) => `<div><h2>${t}</h2>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>`).join('')}<div><h2>Talk to us</h2><a href="tel:${ACADEMY.tel}">${ACADEMY.phone}</a><a href="${ACADEMY.whatsapp}">WhatsApp</a><a href="mailto:${ACADEMY.email}">${ACADEMY.email}</a></div></div></footer></body></html>`);
}
const go = (c, to, cookie) => { c.res.writeHead(303, { location: to, ...(cookie ? { 'set-cookie': cookie } : {}) }); c.res.end(); };
const err = m => m ? `<p class="error" role="alert">${esc(m)}</p>` : '';
const sessionCookie = (t, age) => `sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${process.env.SECURE_COOKIE ? '; Secure' : ''}`;
function signIn(c, id, to = '/dashboard') {
  const t = randomBytes(32).toString('hex');
  run('DELETE FROM sessions WHERE expires<?', Date.now());
  run('INSERT INTO sessions VALUES(?,?,?)', sha(t), id, Date.now() + 6048e5);
  go(c, to, sessionCookie(t, 604800));
}
const safeNext = s => /^\/[a-z-]+$/.test(s || '') ? s : '/dashboard';
const summary = `<aside class="card sum sticky"><h2>Your calculation</h2><dl><dt>Salary</dt><dd data-out="salary">0</dd><dt>Property</dt><dd data-out="property">0</dd><dt>Business</dt><dd data-out="businessResult">0</dd><dt>Taxable income</dt><dd data-out="taxable">0</dd><dt>Surcharge</dt><dd data-out="surcharge">0</dd><dt>Tax for the year</dt><dd class="big" data-out="tax">0</dd><dt>Already paid</dt><dd data-out="paid">0</dd><dt>Balance (minus = refund)</dt><dd class="big" data-out="balance">0</dd></dl><p data-out="basis"></p>`;

function loginPage(c, m, email = '') { page(c, 'Log in', `<div class="narrow card"><h1>Log in</h1>${err(m)}<form method="post">${inp('email', 'Email', 'type="email" required autocomplete="email"', email)}${inp('password', 'Password', 'type="password" required autocomplete="current-password"')}<button>Log in</button></form><p><a href="/forgot">Forgot your password?</a></p><p>New here? <a href="/register">Create a student account</a></p></div>`, m ? 401 : 200); }
const resetUser = t => /^[a-f0-9]{64}$/.test(t || '') && get('SELECT user_id FROM resets WHERE token=? AND expires>?', sha(t), Date.now());
function resetPage(c, token, m) {
  if (!resetUser(token)) return page(c, 'Reset link', '<div class="narrow card"><h1>This link no longer works</h1><p>Reset links work once and last one hour.</p><a class="btn" href="/forgot">Ask for a new link</a></div>', 400);
  page(c, 'New password', `<div class="narrow card"><h1>Choose a new password</h1>${err(m)}<form method="post" action="/reset"><input type="hidden" name="token" value="${token}">${inp('password', 'New password, at least 8 characters', 'type="password" required minlength="8" maxlength="200" autocomplete="new-password"')}${inp('confirm', 'Type it again', 'type="password" required maxlength="200" autocomplete="new-password"')}<button>Save new password</button></form></div>`, m ? 400 : 200);
}
function registerPage(c, m, b = { course: c.url.searchParams.get('course') }, step = 0) { page(c, 'New registration', registerForm({ inp, esc, error: err(m), b, step }), m ? 400 : 200); }
function returnPage(c, m, draft) {
  const row = get('SELECT * FROM returns WHERE user_id=? AND year=?', c.user.id, RATES.year), locked = !!row?.submitted, sample = !locked && draft?.story ? draft : null, v = sample ? sample.data : draft && !draft.story ? draft : row ? JSON.parse(row.data) : {};
  const sec = (t, fs) => `<fieldset class="card" ${locked ? 'disabled' : ''}><legend><h2>${t}</h2></legend><div class="fields">${fs.map(([k, l]) => money(k, l, v)).join('')}</div></fieldset>`;
  let r = computeReturn(v);
  const out = locked ? summary.replace(/(<(?:dd|p)[^>]*data-out="(\w+)"[^>]*>)[^<]*/g, (_, a, k) => a + (k === 'basis' ? (r.salaried ? 'Salaried slabs' : 'Business and other slabs') : rs(r[k]))) : summary;
  page(c, 'Income tax return', `<h1>Income tax return ${RATES.year}</h1>${err(m)}${sample ? `<div class="card"><h2>${sample.title}</h2><p>${sample.story}</p><p class="muted">Saving replaces your current draft.</p></div>` : locked && draft ? err('Reopen your submitted return before loading a case.') : ''}${locked ? `<p class="flash">Submitted for practice on ${row.submitted}. Reference ${row.ref}</p>` : ''}<form method="post" action="/return" class="split" ${locked ? '' : 'data-return'}><div>
${sec('Salary', [['salary', 'Basic salary'], ['allowances', 'Allowances and bonus'], ['exempt', 'Exempt part']])}${sec('Property', [['rent', 'Rent for the year'], ['rentCosts', 'Other rental costs']])}${sec('Business', [['sales', 'Net sales'], ['purchases', 'Purchases'], ['expenses', 'Running expenses']])}${sec('Deductions and tax paid', [['zakat', 'Zakat paid'], ['withheld', 'Tax deducted at source'], ['advance', 'Advance tax paid']])}${sec('Wealth statement', [['openingWealth', 'Net assets, start of year'], ['closingWealth', 'Net assets, end of year'], ['otherInflows', 'Gifts received and other inflows'], ['householdCosts', 'Household spending'], ['gifts', 'Gifts given and other outflows']])}
</div>${out}<p data-wealth></p>${locked ? '<button name="action" value="reopen">Reopen and practise again</button>' : '<button name="action" value="save">Save draft</button> <button class="quiet" style="color:#fff" name="action" value="submit">Submit for practice</button>'}</aside></form>`, m ? 400 : 200);
}
function checkInvoice(b) {
  const x = { kind: b.kind === 'purchase' ? 'purchase' : b.kind === 'sale' ? 'sale' : '', number: (b.number || '').trim().slice(0, 40), date: (b.date || '').trim(), party: (b.party || '').trim().slice(0, 80), hs: (b.hs || '').replace(/\D/g, ''), value: num(b.value), rate: Number(b.rate) };
  const d = new Date(x.date + 'T00:00:00Z');
  const e = !x.kind ? 'type must be sale or purchase' : !x.number ? 'invoice number is missing' : !/^\d{4}-\d\d-\d\d$/.test(x.date) || isNaN(d) || d.toISOString().slice(0, 10) !== x.date ? 'date must be a real date, YYYY-MM-DD' : !x.party ? 'party name is missing' : x.hs.length !== 8 ? 'HS code needs 8 digits' : !x.value ? 'value must be above zero' : !(b.rate !== '' && x.rate >= 0 && x.rate <= 100) ? 'rate must be 0 to 100' : '';
  return [x, e];
}
const addInvoice = (u, x) => run('INSERT INTO invoices(user_id,kind,number,date,party,hs,value,rate) VALUES(?,?,?,?,?,?,?,?)', u, x.kind, x.number, x.date, x.party, x.hs, x.value, x.rate);
const dup = e => /UNIQUE/.test(e.message);
function invoicesPage(c, m, b = {}) {
  const list = all('SELECT * FROM invoices WHERE user_id=? ORDER BY date DESC,id DESC', c.user.id);
  page(c, 'Invoices', `<h1>Invoices</h1>${err(m)}<div class="split"><form class="card" method="post" data-invoice><h2>Add an invoice</h2><div class="fields"><label>Type<select name="kind">${opts(['sale', 'purchase'], b.kind)}</select></label>${inp('number', 'Invoice number', 'required maxlength="40"', b.number)}${inp('date', 'Date', 'type="date" required', b.date || today())}${inp('party', 'Buyer or supplier', 'required maxlength="80"', b.party)}${inp('hs', 'HS code, 8 digits', 'required placeholder="0000.0000"', b.hs)}${inp('value', 'Value before tax', 'required inputmode="decimal"', b.value)}${inp('rate', 'Tax rate %', 'type="number" min="0" max="100" step="0.1" required', b.rate ?? 18)}</div><p>Sales tax: <strong>Rs <span data-tax>0</span></strong></p><button>Add invoice</button></form>
<form class="card" method="post" action="/invoices/import"><h2>Import from CSV</h2><p class="muted">Every row is checked first. If one fails, none are added. <a href="/template.csv" download>Get the template</a></p><label>Choose file<input id="csvfile" type="file" accept=".csv,text/csv"></label><label>Or paste rows<textarea id="csv" name="csv" rows="5" required>${esc(b.csv)}</textarea></label><button>Check and import</button></form></div>
<div class="card scroll"><h2>Recorded invoices</h2>${list.length ? `<table><tr><th>Type</th><th>Number</th><th>Date</th><th>Party</th><th>HS code</th><th class="n">Value</th><th class="n">Tax</th><th></th></tr>${list.map(i => `<tr><td>${i.kind}</td><td>${esc(i.number)}</td><td>${i.date}</td><td>${esc(i.party)}</td><td>${i.hs.slice(0, 4)}.${i.hs.slice(4)}</td><td class="n">${rs(i.value)}</td><td class="n">${rs(invoiceTax(i.value, i.rate))}</td><td><form method="post" action="/invoices/delete"><button class="quiet" name="id" value="${i.id}" aria-label="Delete invoice ${esc(i.number)}">Delete</button></form></td></tr>`).join('')}</table>` : '<p class="muted">No invoices yet. Add one above to start your sales tax month.</p>'}</div>`, m ? 400 : 200);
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
  if (type === 'return') { const x = get('SELECT * FROM returns WHERE ref=? AND submitted IS NOT NULL', Q); return x && found('Return', ['Tax year ' + x.year, 'Submitted ' + x.submitted]); }
  if (type === 'invoice') return all('SELECT * FROM invoices WHERE user_id=? AND number=?', c.user.id, q).map(x => found('Invoice', [`${esc(x.number)}, ${x.kind}, ${x.date}`, esc(x.party), `Rs ${rs(x.value)} plus Rs ${rs(invoiceTax(x.value, x.rate))} tax`])).join('');
  const x = get('SELECT * FROM challans WHERE ref=?', Q);
  return x && (type === 'challan' || x.status !== 'Unpaid') && found(type === 'cpr' ? 'Receipt' : 'Challan', [`${x.head}, ${x.period}`, 'Rs ' + rs(x.amount), 'Status: ' + x.status]);
}
function verifyPanel(c, type, q = '') {
  const [title, about, hint, pick] = VERIFY[type], p = c.url.searchParams, by = p.get('by') === 'name' ? 'name' : 'reg', date = /^\d{4}-\d\d-\d\d$/.test(p.get('date') || '') ? p.get('date') : today();
  const locked = type === 'invoice' && !c.user, code = randomInt(1e5, 1e6);
  const form = type === 'atl-files' ? '<p><a class="btn" href="/atl.csv" download>Download list (CSV)</a></p>' : locked ? '<p>Log in to check your own invoices.</p><p><a class="btn" href="/login?next=/verify">Log in</a></p>'
    : `<form action="/verify"><input type="hidden" name="type" value="${type}"><div class="fields">${pick ? `<label>Parameter type<select name="by"><option value="reg">Registration no.</option><option value="name"${by === 'name' ? ' selected' : ''}>Business name</option></select></label>` : ''}${inp('ref', pick ? 'Registration no. or name' : type === 'invoice' ? 'Invoice number' : 'Reference', `required maxlength="80" placeholder="${hint}"`, q)}${pick ? inp('date', 'Date', 'type="date" required', date) : ''}</div><div class="fields captcha" data-captcha hidden><div><output>${code}</output><button type="button" class="quiet" data-new>New code</button></div><label>Captcha<input inputmode="numeric" autocomplete="off" placeholder="Type the code"></label></div><button>Verify</button></form>`;
  const out = q && !locked && type !== 'atl-files' ? lookup(c, type, q, by, date) || '<h3 class="warn">No match</h3><p>Check the number and the service you chose, then try again.</p>' : `<p>Fill in the form and choose <strong>Verify</strong>, or pick another service from the list.</p>${hint && !locked ? `<p>Example: ${hint}</p>` : ''}`;
  return `<div class="verify" data-verify><nav aria-label="Verification services">${Object.entries(VERIFY).map(([k, v]) => `<a href="/verify?type=${k}"${k === type ? ' aria-current="true"' : ''}>${v[0]}</a>`).join('')}</nav><div class="vbody"><div><h2>${title}</h2><p class="muted">${about}. Practice records only, not FBR data.</p>${form}</div><div class="vout" role="status"><p class="word teal">Verification</p>${out}</div></div></div>`;
}

const open = {
  'GET /': c => page(c, 'Practise Pakistani tax returns', home({ user: c.user, esc, inp, heads: HEADS, verify: verifyPanel(c, 'atl-income') })),
  'GET /cases': c => page(c, 'Practice cases', `<h1>Practice cases</h1><p class="lead">Load a made-up taxpayer, finish the missing parts and submit. Your saved draft stays as it is until you press Save or Submit.</p><div class="grid">${CASES.map((x, i) => `<div class="card"><p class="tag">${x.level}</p><h2>${x.title}</h2><p>${x.story}</p><a class="btn" href="/return?case=${i + 1}">Load this case</a></div>`).join('')}</div>`),
  'GET /whats-new': c => page(c, 'What’s new', `<h1>What’s new</h1>${NEWS.map(([t, d]) => `<div class="card"><h2>${t}</h2><p>${d}</p></div>`).join('')}`),
  'GET /help': c => page(c, 'Help', `<h1>Help</h1><div class="card">${HELP.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><p>Still stuck? <a href="/contact">Contact PTCA</a></p>`),
  'GET /login': c => loginPage(c),
  'GET /forgot': c => page(c, 'Forgot password', `<div class="narrow card"><h1>Forgot your password?</h1><p>Enter your account email, then message PTCA. After confirming it’s you, they will send a link to set a new password.</p><form method="post">${inp('email', 'Email', 'type="email" required maxlength="120" autocomplete="email"')}<button>Request a reset</button></form></div>`),
  'POST /forgot': c => {
    const u = get('SELECT id FROM users WHERE email=?', (c.body.email || '').trim().toLowerCase());
    if (u) run('INSERT INTO resets(user_id,requested) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET requested=excluded.requested', u.id, new Date().toISOString());
    page(c, 'Request received', `<div class="narrow card" role="status"><h1>Now message PTCA</h1><p>If that email has an account, your request is on the list. Message PTCA so they can confirm it’s you and send your link.</p><a class="btn" href="${ACADEMY.whatsapp}?text=${encodeURIComponent('Hello PTCA, I need to reset my practice portal password.')}">Open WhatsApp</a></div>`);
  },
  'GET /reset': c => resetPage(c, c.url.searchParams.get('token')),
  'POST /reset': c => {
    const { token, password: p = '', confirm } = c.body, r = resetUser(token);
    if (!r) return resetPage(c, token);
    if (p.length < 8 || p.length > 200) return resetPage(c, token, 'Use a password of 8 to 200 characters.');
    if (p !== confirm) return resetPage(c, token, 'The two passwords don’t match.');
    const { email } = get('SELECT email FROM users WHERE id=?', r.user_id);
    run('UPDATE users SET pass=? WHERE id=?', hash(p), r.user_id);
    run('DELETE FROM resets WHERE user_id=?', r.user_id);
    run('DELETE FROM sessions WHERE user_id=?', r.user_id);
    for (const k of tries.keys()) if (k.endsWith(email)) tries.delete(k);
    signIn(c, r.user_id);
  },
  'GET /register': c => registerPage(c),
  'GET /guides': c => page(c, 'Guides', `<h1>Guides</h1><p class="lead">Short notes for each part of the lab.</p><div class="card">${GUIDES.map(([t, d], i) => `<details id="${t.toLowerCase().replaceAll(' ', '-')}"${i ? '' : ' open'}><summary>${t}</summary><p>${d}</p></details>`).join('')}</div>`),
  'GET /courses': c => page(c, 'Courses', coursesPage()),
  'GET /mentors': c => page(c, 'Mentors', `<h1>Mentors</h1><p class="lead">The people who teach at ${ACADEMY.short}.</p><div class="grid">${MENTORS.map(([n, r, y, f, slug]) => `<div class="card"><h2>${esc(n)}</h2><p><strong>${esc(r)}</strong></p><p>${y} of experience</p><p class="muted">${esc(f)}</p><a href="${ACADEMY.site}mentors/${slug}/">Full profile</a></div>`).join('')}</div>`),
  'GET /admissions': c => page(c, 'Admissions', `<h1>Admissions</h1><p class="lead">How to join a ${ACADEMY.short} batch.</p><ol class="card steps"><li><strong>Ask.</strong> Tell admissions which course you want, your city, and whether you prefer physical, online or hybrid classes.</li><li><strong>Confirm.</strong> They call you with the fee, batch dates, timings and required documents.</li><li><strong>Register.</strong> Complete the form and pay the fee as advised.</li><li><strong>Begin.</strong> Attend your first class.</li></ol><p><a class="btn" href="${ACADEMY.enroll}">Enrol on the PTCA site</a> <a class="btn ghost" href="${ACADEMY.whatsapp}">WhatsApp admissions</a></p>`),
  'GET /contact': c => page(c, 'Contact', `<h1>Contact PTCA</h1><div class="grid"><div class="card"><h2>Visit</h2><address>${ACADEMY.address}</address><p><a class="btn" href="${esc(ACADEMY.map)}">Get directions</a></p></div><div class="card"><h2>Call or WhatsApp</h2><p><a href="tel:${ACADEMY.tel}">${ACADEMY.phone}</a></p><p><a class="btn" href="${ACADEMY.whatsapp}">Open WhatsApp</a></p></div><div class="card"><h2>Email</h2><p><a href="mailto:${ACADEMY.email}">${ACADEMY.email}</a></p><p>${ACADEMY.social.map(([n, u]) => `<a href="${u}">${n}</a>`).join(' · ')}</p></div></div>`),
  'GET /privacy': c => page(c, 'Privacy', '<h1>Privacy</h1><p class="lead">The portal stores your name, email, a hashed password and the practice figures you enter. If you fill them in, it also stores your gender, date of birth, course, batch, address and mobile number. We don’t ask for your CNIC. One cookie keeps you logged in. Do not enter real tax details.</p>'),
  'GET /template.csv': c => { c.res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8' }); c.res.end('kind,number,date,party,hs,value,rate\nsale,S-001,2026-07-05,Sample Buyer,84713010,50000,18\npurchase,P-001,2026-07-03,Sample Supplier,48025600,20000,18\n'); },
  'GET /atl.csv': c => { c.res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8' }); c.res.end('registration,name,city,income tax,sales tax,ajk\n' + TAXPAYERS.map(t => [t.reg, t.name, t.city, t.income, t.sales, t.ajk].join(',')).join('\n') + '\n'); },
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
    const one = (list, v) => list.includes(v) ? v : '', profile = JSON.stringify({ gender: one(GENDERS, b.gender), dob, course: one(COURSES.map(x => x.slug), b.course), province: one(PROVINCES, b.province), city: (b.city || '').trim().slice(0, 60), address: (b.address || '').trim().slice(0, 160), phone });
    try { signIn(c, run('INSERT INTO users(name,email,batch,pass,profile) VALUES(?,?,?,?,?)', name, email, (b.batch || '').trim().slice(0, 40), hash(p), profile).lastInsertRowid); }
    catch (e) { if (!dup(e)) throw e; registerPage(c, 'That email already has an account. Log in instead.', b, 2); }
  },
  'POST /login': c => {
    const email = (c.body.email || '').trim().toLowerCase().slice(0, 120), key = c.req.socket.remoteAddress + email, now = Date.now();
    for (const [k, v] of tries) if (v.until < now) tries.delete(k);
    const t = tries.get(key) || { n: 0, until: now + 9e5 };
    if (t.n >= 8) return loginPage(c, 'Too many attempts. Try again in 15 minutes.', email);
    const u = get('SELECT * FROM users WHERE email=?', email), ok = matches((c.body.password || '').slice(0, 200), u?.pass || dummy);
    if (!u || !ok) { t.n++; tries.set(key, t); return loginPage(c, 'Email or password is wrong.', email); }
    tries.delete(key); signIn(c, u.id, safeNext(c.url.searchParams.get('next')));
  }
};
const tries = new Map();
const priv = {
  'POST /logout': c => { run('DELETE FROM sessions WHERE token=?', sha(c.sid)); go(c, '/', sessionCookie('', 0)); },
  'GET /dashboard': c => {
    const u = c.user.id, r = get('SELECT * FROM returns WHERE user_id=? AND year=?', u, RATES.year), n = get('SELECT count(*) n FROM invoices WHERE user_id=?', u).n, p = get("SELECT count(*) n FROM challans WHERE user_id=? AND status='Unpaid'", u).n;
    const me = get('SELECT batch,profile FROM users WHERE id=?', u), mine = COURSES.find(x => x.slug === JSON.parse(me.profile || '{}').course);
    page(c, 'Dashboard', `<h1>Salaam, ${esc(c.user.name)}</h1>${mine || me.batch ? `<p class="lead">${[mine?.title, me.batch && 'Batch ' + esc(me.batch)].filter(Boolean).join(' · ')}</p>` : ''}<div class="grid"><div class="card"><h2>Income tax ${RATES.year}</h2><p>${r?.submitted ? 'Submitted for practice' : r ? 'Draft saved' : 'Not started'}</p><a class="btn" href="/return">${r?.submitted ? 'View return' : r ? 'Continue' : 'Start return'}</a></div><div class="card"><h2>Invoices</h2><p>${n} recorded</p><a class="btn" href="/invoices">Open invoices</a></div><div class="card"><h2>Sales tax</h2><p>Worked out from your invoices</p><a class="btn" href="/sales-tax">See a month</a></div><div class="card"><h2>Payments</h2><p>${p} unpaid</p><a class="btn" href="/payments">Open payments</a></div></div>`);
  },
  'GET /maloomat': c => {
    const k = c.url.searchParams.get('show') || '', key = Object.hasOwn(MALOOMAT, k) ? k : 'properties', [t, cols, rows] = MALOOMAT[key];
    page(c, 'Maloomat', `<h1>Maloomat</h1><p class="lead">Made-up records to practise checking a client’s assets against the wealth statement.</p><div class="withside">${side('Record types', Object.entries(MALOOMAT).map(([k, v]) => ['/maloomat?show=' + k, v[0], k === key]))}<div class="card scroll"><h2>${t}</h2><table><tr>${cols.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></div></div>`);
  },
  'GET /return': c => returnPage(c, '', CASES[Number(c.url.searchParams.get('case')) - 1]),
  'POST /return': c => {
    const u = c.user.id, row = get('SELECT * FROM returns WHERE user_id=? AND year=?', u, RATES.year);
    if (c.body.action === 'reopen') { run('UPDATE returns SET submitted=NULL,ref=NULL WHERE user_id=? AND year=?', u, RATES.year); return go(c, '/return'); }
    if (row?.submitted) return go(c, '/return');
    const v = Object.fromEntries(FIELDS.map(k => [k, num(c.body[k])]));
    run('INSERT INTO returns(user_id,year,data) VALUES(?,?,?) ON CONFLICT(user_id,year) DO UPDATE SET data=excluded.data', u, RATES.year, JSON.stringify(v));
    if (c.body.action === 'submit') {
      const r = computeReturn(v);
      if (!r.total) return returnPage(c, 'Draft saved. Enter some income before submitting.', v);
      if (r.unreconciled) return returnPage(c, `Draft saved, but wealth is unreconciled by Rs ${rs(r.unreconciled)}.`, v);
      run('UPDATE returns SET ref=?,submitted=? WHERE user_id=? AND year=?', ref('RT'), today(), u, RATES.year);
    }
    go(c, '/return?done=1');
  },
  'GET /invoices': c => invoicesPage(c),
  'POST /invoices': c => {
    const [x, e] = checkInvoice(c.body); if (e) return invoicesPage(c, 'Not added: ' + e + '.', c.body);
    try { addInvoice(c.user.id, x); } catch (e) { if (!dup(e)) throw e; return invoicesPage(c, 'You already have that invoice number.', c.body); }
    go(c, '/invoices?done=1');
  },
  'POST /invoices/import': c => {
    const lines = (c.body.csv || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), keys = ['kind', 'number', 'date', 'party', 'hs', 'value', 'rate'];
    if (/^"?kind/i.test(lines[0] || '')) lines.shift();
    if (!lines.length || lines.length > 1000) return invoicesPage(c, 'Import between 1 and 1,000 rows.', c.body);
    db.exec('BEGIN');
    for (const [i, l] of lines.entries()) {
      const cells = [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1]?.replaceAll('""', '"') ?? m[2] ?? '').trim());
      let [x, e] = checkInvoice(Object.fromEntries(keys.map((k, j) => [k, k === 'kind' ? cells[j]?.toLowerCase() : cells[j] ?? ''])));
      if (!e) try { addInvoice(c.user.id, x); } catch (z) { e = dup(z) ? 'invoice number is already used' : 'could not be saved'; }
      if (e) { db.exec('ROLLBACK'); return invoicesPage(c, `Nothing imported. Row ${i + 1}: ${e}.`, c.body); }
    }
    db.exec('COMMIT'); go(c, '/invoices?done=1');
  },
  'POST /invoices/delete': c => { run('DELETE FROM invoices WHERE id=? AND user_id=?', num(c.body.id), c.user.id); go(c, '/invoices'); },
  'GET /sales-tax': c => {
    const q = c.url.searchParams.get('month'), last = get('SELECT max(date) d FROM invoices WHERE user_id=?', c.user.id).d;
    const month = /^\d{4}-\d\d$/.test(q || '') ? q : (last || today()).slice(0, 7), list = all('SELECT * FROM invoices WHERE user_id=? AND substr(date,1,7)=?', c.user.id, month);
    const s = k => list.filter(i => i.kind === k).reduce((a, i) => [a[0] + i.value, a[1] + invoiceTax(i.value, i.rate), a[2] + 1], [0, 0, 0]), o = s('sale'), n = s('purchase'), net = o[1] - n[1];
    page(c, 'Sales tax', `<h1>Monthly sales tax</h1><form class="card">${inp('month', 'Month', 'type="month"', month)}<button>Show month</button></form><div class="card scroll"><table><tr><th></th><th class="n">Invoices</th><th class="n">Value</th><th class="n">Tax</th></tr><tr><td>Sales (output)</td><td class="n">${o[2]}</td><td class="n">${rs(o[0])}</td><td class="n">${rs(o[1])}</td></tr><tr><td>Purchases (input)</td><td class="n">${n[2]}</td><td class="n">${rs(n[0])}</td><td class="n">${rs(n[1])}</td></tr><tr><th colspan="3">${net >= 0 ? 'Payable' : 'Carry forward'}</th><th class="n">${rs(Math.abs(net))}</th></tr></table><p class="muted">Simplified: input tax is allowed in full, without the caps that can apply in a real return.</p>${net > 0 ? `<a class="btn" href="/payments?head=Sales+tax&period=${month}&amount=${Math.round(net)}">Create challan</a>` : ''}</div>`);
  },
  'GET /payments': c => payments(c),
  'POST /payments': c => {
    const { head, period } = c.body, amount = num(c.body.amount);
    if (!HEADS.includes(head) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period || '') || !amount) return payments(c, 'Choose a head and month, and enter an amount above zero.', c.body);
    run('INSERT INTO challans(user_id,ref,head,period,amount,status,created) VALUES(?,?,?,?,?,?,?)', c.user.id, ref('CH'), head, period, amount, 'Unpaid', today()); go(c, '/payments?done=1');
  },
  'POST /payments/pay': c => { run("UPDATE challans SET status='Paid (practice)' WHERE id=? AND user_id=?", num(c.body.id), c.user.id); go(c, '/payments'); }
};
function payments(c, m, b) {
  const q = b || Object.fromEntries(c.url.searchParams), list = all('SELECT * FROM challans WHERE user_id=? ORDER BY id DESC', c.user.id);
  const head = HEADS.includes(q.head) ? q.head : HEADS[0];
  page(c, 'e-Payments', `<h1>e-Payments</h1>${err(m)}<div class="withside">${side('Tax types', HEADS.map(h => ['/payments?head=' + encodeURIComponent(h), h, h === head]))}<form class="card" method="post" action="/payments"><h2>${head}: new practice challan</h2><input type="hidden" name="head" value="${head}"><div class="fields">${inp('period', 'Month', 'type="month" required', q.period || today().slice(0, 7))}${inp('amount', 'Amount', 'required inputmode="decimal"', q.amount)}</div><button>Create challan</button></form></div><div class="card scroll"><h2>Your challans</h2>${list.length ? `<table><tr><th>Reference</th><th>Head</th><th>Month</th><th class="n">Amount</th><th>Status</th><th></th></tr>${list.map(x => `<tr><td><a href="/verify?ref=${x.ref}">${x.ref}</a></td><td>${x.head}</td><td>${x.period}</td><td class="n">${rs(x.amount)}</td><td>${x.status}</td><td>${x.status === 'Unpaid' ? `<form method="post" action="/payments/pay"><button class="quiet" name="id" value="${x.id}">Mark as paid</button></form>` : ''}</td></tr>`).join('')}</table>` : '<p class="muted">No challans yet.</p>'}</div>`, m ? 400 : 200);
}
const files = { '/style.css': 'text/css', '/app.js': 'text/javascript', '/tax.js': 'text/javascript', '/logo.png': 'image/png' };

export const server = http.createServer(async (req, res) => {
  try {
    const c = { req, res, url: new URL(req.url, 'http://x'), body: {} }, path = c.url.pathname;
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-frame-options', 'DENY'); res.setHeader('referrer-policy', 'same-origin');
    if (req.method === 'GET' && files[path]) { res.writeHead(200, { 'content-type': files[path] + (path.endsWith('.png') ? '' : '; charset=utf-8') }); return res.end(readFileSync(dir + '/public' + path)); }
    c.sid = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1] || '';
    c.user = c.sid && get('SELECT u.id,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?', sha(c.sid), Date.now());
    if (req.method === 'POST') {
      const o = req.headers.origin;
      if (o && (o === 'null' || new URL(o).host !== req.headers.host)) { res.writeHead(403); return res.end('Cross-site request refused'); }
      const parts = []; let size = 0;
      for await (const x of req) { if ((size += x.length) > 1e6) { res.writeHead(413, { connection: 'close' }); return res.end('Too large'); } parts.push(x); }
      c.body = Object.fromEntries(new URLSearchParams(Buffer.concat(parts).toString()));
    }
    const key = req.method + ' ' + path;
    if (open[key]) return open[key](c);
    if (priv[key]) return c.user ? priv[key](c) : go(c, '/login?next=' + encodeURIComponent(path));
    page(c, 'Not found', '<h1>Page not found</h1><p><a href="/">Go to the home page</a></p>', 404);
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end('Something went wrong. Please try again.'); }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The portal may already be running: http://${HOST}:${PORT}` : e); process.exit(1); });
server.listen(PORT, HOST, () => console.log(`PTCA Practice Portal: http://${HOST}:${PORT}`));
