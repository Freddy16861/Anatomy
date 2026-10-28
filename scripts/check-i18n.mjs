// Checks that every Chinese UI string has an English translation (default language is English).
//   node scripts/check-i18n.mjs        (run `npm run build` first: it reads dist/ for baked-in page text)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { cases } from '../src/portfolio/cases.mjs';
import { CJK, wrappedKeys, transform } from './i18n-scan.mjs';

const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function htmlKeys(html) {
  html = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const out = [];
  for (const m of html.matchAll(/>([^<>]+)</g)) { const t = dec(m[1]).trim(); if (CJK.test(t)) out.push(t); }
  for (const m of html.matchAll(/\b(?:title|aria-label|alt|placeholder|content)="([^"]*)"/g)) { const t = dec(m[1]).trim(); if (CJK.test(t)) out.push(t); }
  return out;
}
const slots = s => [...s.matchAll(/\{(\d+)(?:\*[\d.]+)?\}/g)].map(m => m[1]).sort().join(',');
const load = async file => (await import(pathToFileURL(path.resolve(file)).href)).default;
// A dist page key may be a pattern ("{0} / {1}") that only matches after substitution; try those too.
const patternHit = (key, dict) => Object.keys(dict).some(k => /\{\d+\}/.test(k) && new RegExp('^' + k.split(/(\{\d+\})/).map(p => /^\{\d+\}$/.test(p) ? '.+?' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$', 's').test(key));

const shared = await load('src/i18n/shared-en.js');
let problems = 0;
const report = (scope, kind, items) => {
  if (!items.length) return;
  problems += items.length;
  console.log(`${scope}: ${items.length} ${kind}`);
  for (const i of items.slice(0, 8)) console.log('   ' + JSON.stringify(i).slice(0, 140));
};

async function checkScope(scope, dict, jsKeys, pages, srcFiles) {
  const have = { ...shared, ...dict };
  const wanted = new Set(jsKeys);
  const LANG_NAME = '简体中文'; // the language picker's own label is deliberately not translated
  for (const page of pages) if (existsSync(page)) htmlKeys(readFileSync(page, 'utf8')).forEach(k => k !== LANG_NAME && wanted.add(k));
  report(scope, 'strings without an English translation', [...wanted].filter(k => !(k in have) && !patternHit(k, have)));
  report(scope, 'English values that still contain Chinese', Object.entries(dict).filter(([, v]) => CJK.test(v)).map(([k]) => k));
  report(scope, 'English values with different placeholders', Object.entries(dict).filter(([k, v]) => slots(k) !== slots(v)).map(([k]) => k));
  const unwrapped = [];
  for (const f of srcFiles) transform(readFileSync(f, 'utf8'), { keys: unwrapped });
  report(scope, 'Chinese string literals not wrapped in tr()', unwrapped);
}

for (const c of cases) {
  const srcDir = path.dirname(c.css);
  const files = readdirSync(srcDir).filter(f => /\.(js|mjs)$/.test(f) && !['en.js', 'i18n.js', 'model.mjs'].includes(f)).map(f => path.join(srcDir, f));
  const jsKeys = files.flatMap(f => wrappedKeys(readFileSync(f, 'utf8')));
  await checkScope(c.id, await load(path.join(srcDir, 'en.js')), jsKeys, [c.template, `dist/cases/${c.id}/index.html`], files);
}
await checkScope('portfolio', {}, [], ['dist/index.html'], []);

console.log(problems ? `i18n check: ${problems} problem(s)` : `i18n check passed: ${cases.length} cases, all text has an English translation`);
process.exit(problems ? 1 : 0);
