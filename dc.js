/* Small standalone renderer for the portfolio pages.
   Each page keeps its markup in <template data-dc> and its logic in
   <script type="text/x-dc">. This file fills in {{ values }}, repeats
   <sc-for>, shows <sc-if>, wires events and loads <dc-import> components. */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = this.state || {}; }
    setState(patch) {
      const next = typeof patch === 'function' ? patch(this.state || {}) : patch;
      this.state = Object.assign({}, this.state || {}, next || {});
      if (this.__render) this.__render();
    }
    renderVals() { return {}; }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  const ONLY = /^\{\{\s*([^}]*?)\s*\}\}$/;
  const EVT = { doubleclick: 'dblclick' };

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    let v = scope;
    for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  }
  function fill(str, scope) {
    return str.replace(HOLE, (_, p) => { const v = lookup(p, scope); return v == null ? '' : String(v); });
  }
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  /* Build a fresh DOM tree from template nodes and the current values. */
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'sc-for') {
      const list = lookup((node.getAttribute('list') || '').replace(ONLY, '$1'), scope) || [];
      const as = node.getAttribute('as') || 'item';
      Array.from(list).forEach((item, i) => {
        const s = Object.create(scope); s[as] = item; s.$index = i;
        node.childNodes.forEach((c) => build(c, s, out));
      });
      return;
    }
    if (tag === 'sc-if') {
      const v = lookup((node.getAttribute('value') || '').replace(ONLY, '$1'), scope);
      if (v) node.childNodes.forEach((c) => build(c, scope, out));
      return;
    }
    const el = node.namespaceURI === 'http://www.w3.org/1999/xhtml'
      ? document.createElement(node.localName)
      : document.createElementNS(node.namespaceURI, node.localName);
    el.__h = {};
    for (const a of Array.from(node.attributes)) {
      const n = a.name;
      if (n.startsWith('hint-')) continue;
      const m = a.value.match(ONLY);
      if (/^on[a-z]/i.test(n)) {
        if (m) { const ev = n.slice(2).toLowerCase(); el.__h[EVT[ev] || ev] = lookup(m[1], scope); }
        continue;
      }
      if (tag === 'dc-import' && m) { el.__p = el.__p || {}; el.__p[camel(n)] = lookup(m[1], scope); continue; }
      el.setAttribute(n, fill(a.value, scope));
    }
    const kids = node.content ? node.content.childNodes : node.childNodes;
    if (tag !== 'dc-import') kids.forEach((c) => build(c, scope, el));
    out.appendChild(el);
  }

  function setHandlers(el, h) {
    el.__cur = h || {};
    el.__on = el.__on || {};
    for (const ev in el.__cur) {
      if (!el.__on[ev]) {
        el.__on[ev] = (e) => { const f = el.__cur[ev]; if (typeof f === 'function') f(e); };
        el.addEventListener(ev, el.__on[ev]);
      }
    }
  }

  /* Patch the live DOM to match the new tree so transitions and focus survive. */
  function morph(live, next) {
    const a = live.childNodes, b = Array.from(next.childNodes);
    for (let i = 0; i < b.length; i++) {
      const n = b[i], l = a[i];
      if (!l) { live.appendChild(adopt(n)); continue; }
      if (l.nodeType !== n.nodeType || (n.nodeType === 1 && l.tagName !== n.tagName) ||
          (n.nodeType === 1 && n.tagName.toLowerCase() === 'dc-import' && l.getAttribute('name') !== n.getAttribute('name'))) {
        live.replaceChild(adopt(n), l); continue;
      }
      if (n.nodeType === 3) { if (l.nodeValue !== n.nodeValue) l.nodeValue = n.nodeValue; continue; }
      if (n.nodeType !== 1) continue;
      for (const at of Array.from(l.attributes)) if (!n.hasAttribute(at.name)) l.removeAttribute(at.name);
      for (const at of Array.from(n.attributes)) {
        if (l.getAttribute(at.name) !== at.value) {
          l.setAttribute(at.name, at.value);
          if (at.name === 'value' && 'value' in l && document.activeElement !== l) l.value = at.value;
        }
      }
      setHandlers(l, n.__h);
      if (n.tagName.toLowerCase() === 'dc-import') {
        if (l.__comp) { l.__comp.props = Object.assign({}, l.__comp.props, n.__p || {}); l.__comp.__render(); }
        continue;
      }
      morph(l, n);
    }
    while (a.length > b.length) live.removeChild(live.lastChild);
  }
  function adopt(n) {
    if (n.nodeType === 1) {
      setHandlers(n, n.__h);
      n.querySelectorAll('*').forEach((c) => setHandlers(c, c.__h));
    }
    return n;
  }

  /* Read a page: its template, its head bits and its component class. */
  function parse(doc) {
    const tpl = doc.querySelector('template[data-dc]');
    const sc = doc.querySelector('script[type="text/x-dc"]');
    let defaults = {};
    try {
      const props = JSON.parse(sc.getAttribute('data-props') || '{}');
      for (const k in props) if (k[0] !== '$' && props[k] && 'default' in props[k]) defaults[k] = props[k].default;
    } catch (e) {}
    let Comp = DCLogic;
    try { Comp = new Function('DCLogic', sc.textContent + '\n;return Component;')(DCLogic); } catch (e) { console.error(e); }
    return { tpl, Comp, defaults };
  }

  const cache = {};
  function loadImport(name) {
    if (!cache[name]) {
      cache[name] = fetch(name + '.html').then((r) => r.text()).then((t) => {
        const doc = new DOMParser().parseFromString(t, 'text/html');
        doc.querySelectorAll('head link[rel="stylesheet"], head style').forEach((s) => {
          const key = s.outerHTML;
          if (![...document.head.children].some((h) => h.outerHTML === key)) document.head.appendChild(s.cloneNode(true));
        });
        return parse(doc);
      });
    }
    return cache[name];
  }

  function mount(host, def, props) {
    const comp = new def.Comp(Object.assign({}, def.defaults, props || {}));
    if (!comp.state) comp.state = {};
    host.__comp = comp;
    comp.__render = function () {
      let vals = {};
      try { vals = comp.renderVals() || {}; } catch (e) { console.error(e); }
      const frag = document.createElement('div');
      def.tpl.content.childNodes.forEach((c) => build(c, vals, frag));
      morph(host, frag);
      host.querySelectorAll('dc-import').forEach((d) => {
        if (d.__comp || d.__loading) return;
        d.__loading = true;
        loadImport(d.getAttribute('name')).then((sub) => mount(d, sub, d.__p));
      });
    };
    comp.__render();
    if (comp.componentDidMount) comp.componentDidMount();
  }

  function start() {
    const def = parse(document);
    if (!def.tpl) return;
    const host = document.createElement('div');
    host.className = 'dc-root';
    def.tpl.parentNode.insertBefore(host, def.tpl);
    mount(host, def, {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
