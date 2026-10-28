// Tokenizer-level helpers shared by the i18n codemod and scripts/check-i18n.mjs.
// Chinese is the source language: every user-facing string literal is wrapped as tr('中文')
// and src/i18n/core.js maps it to English from each case's en.js.
export const CJK = /[　-〿㐀-鿿＀-￯]/;
const isIdent = c => /[\w$]/.test(c || '');

// Returns the index just past the string literal starting at i (quote at src[i]).
export function skipString(src, i) {
  const q = src[i];
  if (q === '`') return scanTemplate(src, i).end;
  let j = i + 1;
  while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
  return j + 1;
}

export function skipComment(src, i) {
  if (src[i] === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); return e < 0 ? src.length : e; }
  if (src[i] === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); return e < 0 ? src.length : e + 2; }
  return i;
}

function prevSignificant(src, i) {
  let j = i - 1;
  while (j >= 0 && /\s/.test(src[j])) j--;
  return j;
}

export function skipRegex(src, i) {
  let j = i + 1, cls = false;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') j += 2;
    else if (c === '[') { cls = true; j++; }
    else if (c === ']') { cls = false; j++; }
    else if (c === '/' && !cls) { j++; break; }
    else j++;
  }
  while (/[a-z]/.test(src[j] || '')) j++;
  return j;
}

function regexAllowed(src, i) {
  const p = prevSignificant(src, i);
  if (p < 0) return true;
  if ('(,=:[!&|?{};+-*%<>~^'.includes(src[p])) return true;
  const word = /([A-Za-z]+)$/.exec(src.slice(Math.max(0, p - 10), p + 1));
  return !!word && ['return', 'typeof', 'case', 'in', 'of'].includes(word[1]);
}

// i at the opening backtick. quasis are raw source, exprs are raw expression source.
export function scanTemplate(src, i) {
  const quasis = [], exprs = [];
  let j = i + 1, start = j;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '`') { quasis.push(src.slice(start, j)); return { end: j + 1, quasis, exprs }; }
    if (c === '$' && src[j + 1] === '{') {
      quasis.push(src.slice(start, j));
      let k = j + 2, depth = 1;
      const exprStart = k;
      while (k < src.length && depth) {
        const d = src[k];
        if (d === '"' || d === "'" || d === '`') { k = skipString(src, k); continue; }
        const cm = skipComment(src, k);
        if (cm !== k) { k = cm; continue; }
        if (d === '/' && regexAllowed(src, k)) { k = skipRegex(src, k); continue; }
        if (d === '{') depth++;
        else if (d === '}') depth--;
        k++;
      }
      exprs.push(src.slice(exprStart, k - 1));
      j = k; start = j;
      continue;
    }
    j++;
  }
  throw new Error('Unterminated template literal');
}

// Evaluates a literal's source (without surrounding quotes) to the string it denotes.
export function cook(raw, quote) {
  return new Function(`return ${quote}${raw}${quote}`)();
}

const SKIP_BEFORE = /(===|!==|==|!=|\bcase|\.includes\(|\.indexOf\(|\.startsWith\(|\.endsWith\(|\.split\(|\.test\(|\bimport|\bfrom|\btr\(|\.localeCompare\()\s*$/;

// Walks src, calling visit(kind, info) for each CJK literal. When wrap is true, returns code with tr() wrapping.
export function transform(src, { wrap = true, skipped = [], keys = [] } = {}) {
  let out = '', i = 0, last = 0;
  const flush = (upto) => { out += src.slice(last, upto); last = upto; };
  while (i < src.length) {
    const c = src[i];
    const cm = skipComment(src, i);
    if (cm !== i) { i = cm; continue; }
    if (c === '/' && regexAllowed(src, i)) { i = skipRegex(src, i); continue; }
    if (c === '"' || c === "'") {
      const end = skipString(src, i), lit = src.slice(i, end), raw = lit.slice(1, -1);
      if (CJK.test(raw)) {
        const before = src.slice(Math.max(0, i - 24), i), after = src.slice(end, end + 8);
        const p = prevSignificant(src, i);
        const keyPos = /^\s*:/.test(after) && (src[p] === '{' || src[p] === ',');
        if (keyPos || SKIP_BEFORE.test(before)) skipped.push(`${before.trim().slice(-20)} ${lit.slice(0, 30)}`);
        else { keys.push(cook(raw, c)); flush(i); out += `tr(${lit})`; last = end; i = end; continue; }
      }
      i = end; continue;
    }
    if (c === '`') {
      const t = scanTemplate(src, i);
      const tagged = isIdent(src[i - 1]) || src[i - 1] === ')' || src.slice(i - 3, i) === 'tr(';
      const hasCjk = t.quasis.some(q => CJK.test(q));
      const exprs = t.exprs.map(e => transform(e, { wrap, skipped, keys }));
      if (hasCjk && !tagged) {
        let tpl = '';
        t.quasis.forEach((q, n) => { tpl += q + (n < exprs.length ? `{${n}}` : ''); });
        keys.push(cook(tpl, '`'));
        flush(i);
        out += `tr(\`${tpl}\`${exprs.map(e => ', ' + e).join('')})`;
      } else {
        flush(i);
        out += '`' + t.quasis.map((q, n) => q + (n < exprs.length ? '${' + exprs[n] + '}' : '')).join('') + '`';
      }
      last = t.end; i = t.end; continue;
    }
    i++;
  }
  flush(src.length);
  return out;
}

// Keys already wrapped in a file (used by the checker).
export function wrappedKeys(src) {
  const keys = [];
  let i = 0;
  while (i < src.length) {
    const cm = skipComment(src, i);
    if (cm !== i) { i = cm; continue; }
    const c = src[i];
    if (c === '/' && regexAllowed(src, i)) { i = skipRegex(src, i); continue; }
    if (c === 't' && src.startsWith('tr(', i) && !isIdent(src[i - 1])) {
      let j = i + 3;
      while (/\s/.test(src[j])) j++;
      const q = src[j];
      if (q === '"' || q === "'") { const e = skipString(src, j); keys.push(cook(src.slice(j + 1, e - 1), q)); }
      else if (q === '`') { const t = scanTemplate(src, j); keys.push(cook(t.quasis.reduce((a, s, n) => a + s + (n < t.exprs.length ? `{${n}}` : ''), ''), '`')); }
      i = j; continue;
    }
    if (c === '"' || c === "'") { i = skipString(src, i); continue; }
    if (c === '`') {
      const t = scanTemplate(src, i);
      for (const e of t.exprs) keys.push(...wrappedKeys(e));
      i = t.end; continue;
    }
    i++;
  }
  return keys;
}
