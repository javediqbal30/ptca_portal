import { computeReturn, invoiceTax } from '/tax.js';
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
  const open = document.querySelector('#nav').classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', open);
});
document.querySelector('[data-show]')?.addEventListener('change', e => { e.target.form.password.type = e.target.checked ? 'text' : 'password'; });
document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', () => { document.querySelector('#nav').classList.remove('open'); document.querySelector('.menu').setAttribute('aria-expanded', false); }));
// Verification services switch and answer in place. Without scripts the same links and form open /verify.
const captcha = root => {
  const box = root.querySelector('[data-captcha]'); if (!box) return;
  const code = box.querySelector('output'), input = box.querySelector('input');
  box.hidden = false; input.required = true;
  const check = () => input.setCustomValidity(!input.value || input.value.trim() === code.textContent ? '' : 'The code does not match.');
  input.addEventListener('input', check);
  box.querySelector('[data-new]').addEventListener('click', () => { code.textContent = 100000 + Math.floor(Math.random() * 900000); input.value = ''; check(); input.focus(); });
};
const wire = root => {
  captcha(root);
  let turn = 0;
  const load = async (url, focus) => {
    const mine = ++turn;
    try {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status);
      const next = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('[data-verify]');
      if (mine !== turn) return;
      root.replaceWith(next); wire(next); next.querySelector(focus)?.focus({ preventScroll: true });
      if (location.pathname === '/verify') history.replaceState(null, '', url);
    } catch { location.href = url; }
  };
  root.querySelectorAll('nav a').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); load(a.href, 'nav [aria-current]'); }));
  root.querySelector('form')?.addEventListener('submit', e => { e.preventDefault(); load('/verify?' + new URLSearchParams(new FormData(e.target)), '[name=ref]'); });
};
document.querySelectorAll('[data-verify]').forEach(wire);
const openGuide = () => { const d = location.hash && document.getElementById(location.hash.slice(1)); if (d?.tagName === 'DETAILS') d.open = true; };
addEventListener('hashchange', openGuide); openGuide();
document.querySelectorAll('[data-slider]').forEach(root => {
  const slides = [...root.querySelectorAll('.slide')], dots = [...root.querySelectorAll('[data-go]')], pause = root.querySelector('[data-pause]');
  let at = 0, timer, stopped = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = n => { at = n % slides.length; slides.forEach((x, i) => { x.classList.toggle('on', i === at); x.inert = i !== at; }); dots.forEach((x, i) => i === at ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')); };
  // Slides change every 4 seconds, and wait while a keyboard user is on a slide's link.
  const run = () => { clearInterval(timer); if (!stopped) timer = setInterval(() => { if (!root.querySelector('.slide :focus-visible')) show(at + 1); }, 4000); pause.textContent = stopped ? 'Play' : 'Pause'; };
  dots.forEach((x, i) => x.addEventListener('click', () => { show(i); run(); }));
  pause.addEventListener('click', () => { stopped = !stopped; run(); });
  show(0); run();
});
const drop = document.querySelector('.drop');
if (drop) {
  const close = () => { drop.open = false; };
  document.addEventListener('click', e => { if (!drop.contains(e.target) || e.target.closest('.mega a')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drop.open) { close(); drop.querySelector('summary').focus(); } });
}
const filter = document.querySelector('[data-filter]');
if (filter) {
  const cards = [...document.querySelectorAll('.course')];
  const run = () => { const f = new FormData(filter), a = f.get('area'), m = f.get('mode'); let n = 0; cards.forEach(x => { const on = (!a || x.dataset.area === a) && (!m || x.dataset.mode.split(' ').includes(m)); x.hidden = !on; n += on; }); filter.querySelector('[data-count]').textContent = n ? `${n} of ${cards.length} courses` : 'No course matches. Try another class type.'; };
  filter.hidden = false; filter.addEventListener('change', run); run();
  addEventListener('hashchange', () => { filter.reset(); run(); document.getElementById(location.hash.slice(1))?.scrollIntoView(); });
}
// Registration opens one step at a time. Without scripts every step shows on one page.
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
