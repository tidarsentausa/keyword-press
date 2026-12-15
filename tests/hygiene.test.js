import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function walk(dir, extensions) {
  const out = [];
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return out;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name).split(path.sep).join('/');
    if (entry.isDirectory()) out.push(...walk(rel, extensions));
    else if (extensions.some((ext) => entry.name.endsWith(ext))) out.push(rel);
  }
  return out;
}

// Remote asset loads, trackers and third-party UI kits that must never sneak back into the frontend.
const REMOTE_ASSET_PATTERNS = [
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /cdn\.tailwindcss\.com/i,
  /cdn\.jsdelivr\.net/i,
  /unpkg\.com/i,
  /cdnjs\.cloudflare\.com/i,
  /aistudiocdn\.com/i,
  /res\.cloudinary\.com/i,
  /googletagmanager\.com/i,
  /google-analytics\.com/i,
  /statcounter\.com/i,
  /@import\s+url\(\s*['"]?https?:/i,
  /<script[^>]+\bsrc=["']https?:/i,
  /<link[^>]+\bhref=["']https?:/i,
];

test('server has zero npm runtime dependencies (only node: built-ins and relative imports)', () => {
  const files = walk('server', ['.js']);
  assert.ok(files.length >= 6, 'expected server source files');
  for (const file of files) {
    const source = read(file);
    const specifiers = [...source.matchAll(/(?:^|\n)\s*import\s[\s\S]*?from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const specifier of specifiers) {
      assert.ok(
        specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'),
        `${file} imports "${specifier}" which is not a Node built-in or local module`
      );
    }
  }
});

test('frontend loads no remote scripts, styles, fonts, images or trackers', () => {
  const files = ['index.html', ...walk('src', ['.jsx', '.js', '.css']), ...walk('public', ['.html', '.css', '.svg', '.webmanifest'])];
  for (const file of files) {
    const source = read(file);
    for (const pattern of REMOTE_ASSET_PATTERNS) {
      assert.ok(!pattern.test(source), `${file} matches a remote asset or tracker pattern: ${pattern}`);
    }
  }
  // The document must not carry inline scripts (the CSP only allows same-origin scripts).
  const html = read('index.html');
  assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), false, 'index.html should not contain inline scripts');
});

test('interface source carries no leftover inspiration-domain references', () => {
  const files = ['index.html', ...walk('src', ['.jsx', '.js', '.css']), ...walk('public', ['.html', '.css', '.svg', '.webmanifest'])];
  for (const file of files) {
    assert.ok(!/keywordsheeter/i.test(read(file)), `${file} still references keywordsheeter`);
    assert.ok(!/\.xyz\b/i.test(read(file)), `${file} still references a .xyz domain`);
  }
});

test('prebuilt dist/ is present, complete and same-origin', () => {
  assert.ok(fs.existsSync(path.join(root, 'dist/index.html')), 'dist/index.html is missing; run npm run build');
  const html = read('dist/index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 3, 'expected stylesheet, script, icon and manifest references in dist/index.html');
  for (const ref of refs) {
    assert.ok(ref.startsWith('/'), `dist/index.html references a non-local URL: ${ref}`);
    assert.ok(fs.existsSync(path.join(root, 'dist', ref)), `missing built file referenced by index.html: ${ref}`);
  }
  const assets = fs.readdirSync(path.join(root, 'dist/assets'));
  assert.ok(assets.some((name) => name.endsWith('.js')), 'dist/assets should contain the bundled script');
  assert.ok(assets.some((name) => name.endsWith('.css')), 'dist/assets should contain the stylesheet');
  assert.ok(assets.some((name) => name.endsWith('.woff2')), 'fonts should be bundled into dist/assets');
  for (const name of assets.filter((entry) => /\.(css|js)$/.test(entry))) {
    const text = fs.readFileSync(path.join(root, 'dist/assets', name), 'utf8');
    assert.ok(!/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss|googletagmanager|google-analytics|statcounter/i.test(text), `${name} contains a remote asset or analytics reference`);
  }
});
