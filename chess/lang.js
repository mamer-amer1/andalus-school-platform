/* English for the chess pages. It follows the same choice as the rest of the platform (siteLang on this device),
   and has its own small switch in the corner. The chess texts' English is in /i18n/chess-en.json, loaded only when
   English is on. Names, announcements and anything people write themselves stay as written.
   Printed cards, certificates and PDF reports keep their Arabic layout. */
(function () {
  let on = false; try { on = localStorage.getItem('siteLang') === 'en'; } catch (e) {}
  const toggle = () => { try { localStorage.setItem('siteLang', on ? 'ar' : 'en'); } catch (e) {} location.reload(); };
  const addSwitch = () => {
    if (document.getElementById('chLang')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'chLang'; b.setAttribute('data-nolang', '');
    b.textContent = on ? 'العربية' : 'English'; b.lang = on ? 'ar' : 'en'; b.onclick = toggle;
    b.style.cssText = 'position:fixed;bottom:14px;inset-inline-start:14px;z-index:9999;border:1px solid #d6deea;border-radius:999px;padding:7px 15px;background:#fff;color:#123885;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(15,23,42,.12)';
    document.body.appendChild(b);
  };
  if (document.body) addSwitch(); else document.addEventListener('DOMContentLoaded', addSwitch);
  if (!on) return;

  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';
  /* dates and numbers: the same calls in en-GB */
  const fix = l => { const one = x => typeof x === 'string' && /^ar\b/i.test(x) ? x.replace(/^ar(-[A-Za-z]{2})?/i, 'en-GB') : x; return Array.isArray(l) ? l.map(one) : one(l); };
  const D = Date.prototype; ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'].forEach(m => { const o = D[m]; D[m] = function (l, opt) { return o.call(this, fix(l), opt); }; });
  const N = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function (l, opt) { return N.call(this, fix(l), opt); };

  const AR = /[\u0600-\u06FF]/, norm = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  const X = new Map(), PAT = new Map();
  const patTr = k => {
    const seen = new Set(), ar = t => (String(t).match(/[\u0621-\u064A]/g) || []).length;
    for (const w of k.match(/[\u0600-\u06FF]+/g) || []) { if (seen.has(w)) continue; seen.add(w);
      for (const e of PAT.get(w) || []) { if (e.lit < 4) continue; const m = k.match(e.re); if (!m) continue;
        let cap = 0; const g = e.order.map((_, j) => { const x = m[j + 1] || '', t = X.get(norm(x)); if (t == null) cap += ar(x); return t != null ? t : x; });
        if (!e.nm && (cap > e.lit || (e.n > 1 && cap * 2 > e.lit))) continue; if (e.nm && g.some(x => x.split(/\s+/).length > 5)) continue;
        return e.v.replace(/\{(\d+)\}/g, (x, i) => { const j = e.order.indexOf(+i); return j >= 0 ? g[j] : ''; }); } }
    return null; };
  const tr = s => { const k = norm(s); if (!k || !AR.test(k)) return null; let v = X.get(k);
    if (v == null) { const m = k.match(/^([^\p{L}\p{N}«("“]+)(.+?)([\s\p{Extended_Pictographic}\uFE0F\u200d]*)$/u); if (m) { const c = norm(m[2]); if (X.has(c)) v = m[1] + X.get(c) + m[3]; else { const pv = patTr(c); if (pv != null) v = m[1] + pv + m[3]; } } }
    if (v == null) { const m = k.match(/^(.+?)([\s\p{Extended_Pictographic}\uFE0F\u200d:：.،؛!؟?]+)$/u); if (m && X.has(norm(m[1]))) v = X.get(norm(m[1])) + m[2].replace(/،/g, ',').replace(/؛/g, ';').replace(/؟/g, '?'); }
    if (v == null) v = patTr(k); if (v == null) return null; return s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0]; };
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const node = n => { const p = n.parentElement; if (!p || p.closest('script,style,textarea,[contenteditable=true],[data-nolang]')) return; const v = tr(n.nodeValue); if (v != null && v !== n.nodeValue) n.nodeValue = v; };
  const el = e => { if (!e || e.nodeType !== 1 || e.closest('script,style,[data-nolang]')) return; ATTRS.forEach(a => { const o = e.getAttribute(a); if (!o) return; const v = tr(o); if (v != null && v !== o) e.setAttribute(a, v); }); };
  const walk = r => { if (!r) return; if (r.nodeType === 3) { node(r); return; } if (r.nodeType !== 1 && r.nodeType !== 9) return;
    const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), L = []; while (tw.nextNode()) L.push(tw.currentNode); L.forEach(node);
    if (r.nodeType === 1) el(r); (r.querySelectorAll ? r.querySelectorAll('[placeholder],[title],[aria-label],img[alt]') : []).forEach(el); };
  const titleFix = () => { const v = tr(document.title); if (v && v !== document.title) document.title = v; };
  const start = () => {
    document.body.style.direction = 'ltr'; walk(document.body); titleFix();
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') node(m.target); else if (m.type === 'attributes') el(m.target); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    const t = document.querySelector('title'); if (t) new MutationObserver(titleFix).observe(t, { subtree: true, childList: true, characterData: true });
  };
  fetch('/i18n/chess-en.json?v=1').then(r => r.ok ? r.json() : null).then(j => { if (!j) return;
    Object.entries(j.x || {}).forEach(([k, v]) => X.set(norm(k), v));
    (j.p || []).forEach(([k, v, nm]) => { const parts = norm(k).split(/\{(\d+)\}/); let re = '^'; const order = [];
      parts.forEach((t, i) => { if (i % 2) { re += '(.+?)'; order.push(+t); } else re += t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }); re += '$';
      const lits = parts.filter((t, i) => !(i % 2) && AR.test(t)); if (!lits.length) return; const w = lits.sort((a, b) => b.length - a.length)[0].match(/[\u0600-\u06FF]+/)[0];
      const e = { re: new RegExp(re, 'u'), order, v, lit: (lits.join('').match(/[\u0621-\u064A]/g) || []).length, n: order.length, nm: !!nm };
      const L = PAT.get(w); if (L) L.push(e); else PAT.set(w, [e]); });
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }).catch(() => {});
})();
