import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const dir = resolve(import.meta.dirname, '..');

test('static build matches Cloudflare Workers assets config', async () => {
  await import('../build.js');
  const config = JSON.parse(readFileSync(dir + '/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(config.assets.directory, './dist');
  assert.equal(config.build.command, 'node build.js');
  for (const f of ['index.html', '404.html', 'portal.js', 'style.css', 'tax.js', 'logo.png', 'template.csv', 'atl.csv', 'modules/academy.js', 'modules/home.js', 'modules/views.js', 'modules/portal-content.js', 'modules/practice-data.js']) {
    assert.ok(existsSync(`${dir}/dist/${f}`), f);
  }
  const html = readFileSync(dir + '/dist/index.html', 'utf8');
  assert.match(html, /href="\/style\.css"/);
  assert.match(html, /src="\/portal\.js"/);
  const source = readFileSync(dir + '/dist/portal.js', 'utf8');
  for (const [, spec] of source.matchAll(/from '(\.[^']+)'/g)) {
    assert.ok(existsSync(resolve(dir + '/dist', spec)), spec);
  }
});
