// Fredgineer UI language: English by default, 简体中文 optional.
//
// Chinese is the source language. User-facing JS strings are wrapped as tr('中文') or
// tr(`中文 {0}`, value); each case ships an English table (cases/<id>/src/en.js) keyed by the
// Chinese text. Static markup (HTML templates, build-time pages and SVG) is translated in place by
// a DOM pass plus a MutationObserver, so text set later through textContent/innerHTML is covered.
// Switching language reloads the page; the choice is kept in localStorage for every page.
// Outside a browser (build scripts, node checks) tr() is the identity, so models stay Chinese there.
import shared from './shared-en.js';

const STORAGE_KEY = 'fredgineer.lang';
const CJK = /[　-〿㐀-鿿＀-￯]/;
const ATTRS = ['title', 'aria-label', 'alt', 'placeholder', 'content'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'zh-CN', name: '简体中文' }
];

const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
const dicts = [shared];
const patterns = [];
export const missing = new Set();
if (inBrowser) window.__i18nMissing = missing; // for browser QA: text no table covered
let started = false;

function read() {
  if (!inBrowser) return 'zh-CN';
  try {
    const asked = new URLSearchParams(location.search).get('lang');
    if (asked) {
      const code = /^zh/i.test(asked) ? 'zh-CN' : 'en';
      try { localStorage.setItem(STORAGE_KEY, code); } catch { /* applies to this page only */ }
      return code;
    }
  } catch { /* fall through */ }
  try {
    return localStorage.getItem(STORAGE_KEY) === 'zh-CN' ? 'zh-CN' : 'en';
  } catch {
    return 'en';
  }
}
const lang = read();
export const getLanguage = () => lang;

// {n} inserts argument n; {n*k} inserts it times k (for 万/亿 style units, e.g. 8.3 万 -> 83,000).
const format = (text, args) => (args.length
  ? text.replace(/\{(\d+)(?:\*([\d.]+))?\}/g, (m, n, k) => {
    if (n >= args.length) return m;
    return k ? Math.round(Number(args[n]) * Number(k)).toLocaleString('en-US') : String(args[n]);
  })
  : text);

function lookup(key) {
  for (let i = dicts.length - 1; i >= 0; i--) if (key in dicts[i]) return dicts[i][key];
  return undefined;
}

function addPatterns(dict) {
  for (const key of Object.keys(dict)) {
    if (!/\{\d+\}/.test(key)) continue;
    const order = [];
    const source = key.split(/(\{\d+\})/).map(part => {
      const m = /^\{(\d+)\}$/.exec(part);
      if (m) { order.push(Number(m[1])); return '(.+?)'; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    patterns.push({ re: new RegExp(`^${source}$`, 's'), order, key });
  }
}
addPatterns(shared);

function translateString(raw) {
  const trimmed = raw.trim();
  if (!trimmed || !CJK.test(trimmed)) return raw;
  const lead = raw.slice(0, raw.indexOf(trimmed)), trail = raw.slice(lead.length + trimmed.length);
  let hit = lookup(trimmed);
  if (hit === undefined) {
    for (let i = patterns.length - 1; i >= 0 && hit === undefined; i--) {
      const m = patterns[i].re.exec(trimmed);
      if (!m) continue;
      const args = [];
      patterns[i].order.forEach((slot, n) => { args[slot] = translateString(m[n + 1]); });
      hit = format(lookup(patterns[i].key), args);
    }
  }
  if (hit === undefined) { missing.add(trimmed); return raw; }
  return lead + hit + trail;
}

// Registers a case's English table and returns its tr().
export function createTr(dict) {
  dicts.push(dict);
  addPatterns(dict);
  if (inBrowser) startDom();
  return tr;
}

export function tr(key, ...args) {
  let text = key;
  if (lang === 'en') {
    const hit = lookup(key);
    if (hit !== undefined) text = hit;
    else if (CJK.test(key)) missing.add(key);
  }
  return format(text, args);
}

const noTranslate = node => !!(node.parentElement && node.parentElement.closest('[translate="no"]'));

function translateTextNode(node) {
  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName) || !CJK.test(node.nodeValue) || noTranslate(node)) return;
  let next = translateString(node.nodeValue);
  if (next === node.nodeValue) return;
  // Chinese runs straight against inline elements (<b>…</b>个词); English words need a space there.
  const before = node.previousSibling, after = node.nextSibling;
  if (before && before.nodeType === 1 && /^[A-Za-z0-9(“"']/.test(next) && !/\s$/.test(before.textContent)) next = ' ' + next;
  if (after && after.nodeType === 1 && /[A-Za-z0-9)”"'.]$/.test(next) && !/^\s/.test(after.textContent)) next += ' ';
  node.nodeValue = next;
}

function translateAttrs(el) {
  if (!el.getAttribute || el.closest('[translate="no"]')) return;
  for (const name of ATTRS) {
    if (name === 'content' && el.tagName !== 'META') continue;
    const value = el.getAttribute(name);
    if (value && CJK.test(value)) {
      const next = translateString(value);
      if (next !== value) el.setAttribute(name, next);
    }
  }
}

function translateTree(root) {
  if (root.nodeType === 3) return translateTextNode(root);
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  const el = root.nodeType === 9 ? root.documentElement : root;
  translateAttrs(el);
  el.querySelectorAll('[title],[aria-label],[alt],[placeholder],meta[content]').forEach(translateAttrs);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) translateTextNode(node);
}

function wireSelects() {
  for (const select of document.querySelectorAll('select.lang-select')) {
    if (select.dataset.wired) continue;
    select.dataset.wired = '1';
    select.value = lang;
    select.addEventListener('change', () => {
      let stored = true;
      try { localStorage.setItem(STORAGE_KEY, select.value); } catch { stored = false; }
      const url = new URL(location.href);
      if (stored) url.searchParams.delete('lang');
      else url.searchParams.set('lang', select.value);
      location.replace(url.href);
    });
  }
}

function startDom() {
  document.documentElement.lang = lang;
  if (lang === 'en') translateTree(document);
  wireSelects();
  if (started) return;
  started = true;
  document.addEventListener('DOMContentLoaded', () => {
    if (lang === 'en') translateTree(document);
    wireSelects();
  });
  if (lang !== 'en') return;
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(translateTree);
      else if (r.type === 'characterData') translateTextNode(r.target);
      else translateAttrs(r.target);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
