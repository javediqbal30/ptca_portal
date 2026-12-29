// Builds the browser version of the portal into dist/ for Cloudflare Workers static assets.
// The Node + SQLite server in server.js stays the source of truth for local use and tests.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { TAXPAYERS } from './practice-data.js';

const dir = import.meta.dirname, out = dir + '/dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + '/modules', { recursive: true });

for (const f of ['style.css', 'tax.js', 'logo.png']) copyFileSync(`${dir}/public/${f}`, `${out}/${f}`);
for (const f of ['academy.js', 'home.js', 'portal-content.js', 'practice-data.js', 'views.js']) copyFileSync(`${dir}/${f}`, `${out}/modules/${f}`);
copyFileSync(`${dir}/static/portal.js`, `${out}/portal.js`);

writeFileSync(`${out}/template.csv`, 'kind,number,date,party,hs,value,rate\nsale,S-001,2026-07-05,Sample Buyer,84713010,50000,18\npurchase,P-001,2026-07-03,Sample Supplier,48025600,20000,18\n');
writeFileSync(`${out}/atl.csv`, 'registration,name,city,income tax,sales tax,ajk\n' + TAXPAYERS.map(t => [t.reg, t.name, t.city, t.income, t.sales, t.ajk].join(',')).join('\n') + '\n');

const shell = body => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PTCA Practice Portal</title><link rel="icon" href="/logo.png"><link rel="stylesheet" href="/style.css"></head><body><div id="app">${body}</div><noscript><div class="wrap inner"><h1>PTCA Practice Portal</h1><p>Please enable JavaScript to use the practice portal.</p></div></noscript><script type="module" src="/portal.js"></script></body></html>`;
writeFileSync(`${out}/index.html`, shell('<div class="wrap inner"><h1>Loading PTCA Practice Portal…</h1></div>'));
writeFileSync(`${out}/404.html`, shell('<div class="wrap inner"><h1>Page not found</h1><p><a href="/">Go to the home page</a></p></div>'));

console.log('Built static portal in dist/');
