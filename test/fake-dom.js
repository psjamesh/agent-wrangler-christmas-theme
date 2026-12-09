export function fakeDom() {
  const observers = new Set();
  const timers = new Set();
  let nextTimer = 1;

  const notify = (target, record) => {
    for (const mo of observers) {
      for (const [node, opts] of mo.targets) {
        if (node !== target) continue;
        if (record.type === 'attributes' && !(opts.attributes && (!opts.attributeFilter || opts.attributeFilter.includes(record.attributeName)))) continue;
        if (record.type === 'childList' && !opts.childList) continue;
        mo.queue.push(record);
        if (!mo.scheduled) {
          mo.scheduled = true;
          queueMicrotask(() => {
            mo.scheduled = false;
            const records = mo.queue.splice(0);
            if (records.length && observers.has(mo)) mo.callback(records, mo);
          });
        }
      }
    }
  };

  class Style {
    constructor(el) { this.el = el; this.props = new Map(); }
    setProperty(k, v) { this.props.set(k, String(v)); notify(this.el, { type: 'attributes', attributeName: 'style' }); }
    removeProperty(k) { this.props.delete(k); notify(this.el, { type: 'attributes', attributeName: 'style' }); }
    getPropertyValue(k) { return this.props.get(k) ?? ''; }
    set cssText(v) { this._css = v; }
    get cssText() { return this._css ?? ''; }
  }

  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attrs = new Map();
      this.dataset = {};
      this.style = new Style(this);
      this.listeners = new Map();
      this.innerHTML = '';
      this.offsetWidth = 0;
      const classes = new Set();
      this.classList = {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, on = !classes.has(c)) => { if (on) classes.add(c); else classes.delete(c); return on; },
        contains: (c) => classes.has(c),
      };
    }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    appendChild(c) {
      c.parentNode?.removeChild(c);
      this.children.push(c);
      c.parentNode = this;
      notify(this, { type: 'childList' });
      return c;
    }
    removeChild(c) {
      const at = this.children.indexOf(c);
      if (at >= 0) this.children.splice(at, 1);
      c.parentNode = null;
      notify(this, { type: 'childList' });
      return c;
    }
    replaceChildren(...nodes) {
      for (const c of [...this.children]) this.removeChild(c);
      for (const n of nodes) this.appendChild(n);
    }
    remove() { this.parentNode?.removeChild(this); }
    get isConnected() {
      let n = this;
      while (n.parentNode) n = n.parentNode;
      return n === doc.documentElement;
    }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  }

  const all = (node, out = []) => { for (const c of node.children) { out.push(c); all(c, out); } return out; };
  const matches = (el, sel) => {
    const m = /^([a-z]+)?(?:#([\w-]+))?(?:\[data-([\w-]+)="([^"]*)"\])?$/.exec(sel);
    if (!m) throw new Error(`unsupported selector ${sel}`);
    const [, tag, id, key, value] = m;
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    if (id && el.id !== id) return false;
    if (key && el.dataset[key] !== value) return false;
    return true;
  };

  const documentElement = new Element('html');
  const head = new Element('head');
  const body = new Element('body');
  documentElement.appendChild(head);
  documentElement.appendChild(body);
  documentElement.clientWidth = 1280;

  const docListeners = new Map();
  const doc = {
    documentElement,
    head,
    body,
    hidden: false,
    createElement: (tag) => new Element(tag),
    createElementNS: (_ns, tag) => new Element(tag),
    querySelectorAll: (sel) => all(documentElement).filter((el) => matches(el, sel)),
    querySelector: (sel) => all(documentElement).find((el) => matches(el, sel)) ?? null,
    addEventListener(type, fn) { if (!docListeners.has(type)) docListeners.set(type, new Set()); docListeners.get(type).add(fn); },
    removeEventListener(type, fn) { docListeners.get(type)?.delete(fn); },
    dispatch(type) { for (const fn of docListeners.get(type) ?? []) fn({ type }); },
  };

  class MutationObserver {
    constructor(callback) { this.callback = callback; this.targets = new Map(); this.queue = []; }
    observe(node, opts) { this.targets.set(node, opts); observers.add(this); }
    disconnect() { this.targets.clear(); this.queue = []; observers.delete(this); }
  }

  const winListeners = new Map();
  const win = {
    innerWidth: 1280,
    MutationObserver,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    setTimeout: () => { const id = nextTimer++; timers.add(id); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, new Set()); winListeners.get(type).add(fn); },
    removeEventListener(type, fn) { winListeners.get(type)?.delete(fn); },
  };

  return {
    doc,
    win,
    counts: () => ({
      observers: observers.size,
      scenes: doc.querySelectorAll('div#christmas-scene').length,
      lights: doc.querySelectorAll('div#christmas-lights').length,
      timers: timers.size,
      visibilityListeners: docListeners.get('visibilitychange')?.size ?? 0,
      resizeListeners: winListeners.get('resize')?.size ?? 0,
    }),
  };
}

export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
