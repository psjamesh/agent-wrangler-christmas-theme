const SENTINEL = '--christmas-scene';
const SVG_NS = 'http://www.w3.org/2000/svg';
const ROOT_STYLE = 'position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;contain:strict;';
export const LIGHTS_Z = 2147483647;
export const LIGHTS_HEIGHT = 64;
const LIGHTS_STYLE = `position:fixed;top:0;left:0;right:0;height:${LIGHTS_HEIGHT}px;z-index:${LIGHTS_Z};pointer-events:none;overflow:hidden;contain:strict;`;
export const BULB_COLOURS = ['red', 'gold', 'green', 'blue', 'pink'];
export const BULB_SPACING = 54;
const SWAG_BULBS = 6;
export const SWAG_TOP = 3;
export const SWAG_DEPTH = 22;
const FIRST_FLIGHT_MS = [20_000, 45_000];
const FLIGHT_GAP_MS = [180_000, 360_000];

const EXT_ID = 'christmas-theme';
const LIVE = Symbol.for('agent-wrangler.christmas-theme');

export default {
  register(slots) {
    attach(slots.api, globalThis.document, globalThis.window);
  },
};

export function attach(api, doc, win) {
  const links = doc.querySelectorAll(`link[data-ext="${EXT_ID}"]`);
  const sheet = links[links.length - 1];
  if (!sheet?.parentNode) return null;
  globalThis[LIVE]?.dispose();
  const controller = createController(api, doc, win);
  const unloadWatch = new win.MutationObserver(() => { if (!sheet.isConnected) live.dispose(); });
  let disposed = false;
  const live = {
    dispose() {
      if (disposed) return;
      disposed = true;
      unloadWatch.disconnect();
      controller.dispose();
      if (globalThis[LIVE] === live) delete globalThis[LIVE];
    },
  };
  unloadWatch.observe(sheet.parentNode, { childList: true });
  globalThis[LIVE] = live;
  return live;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

export function treePath(cx, base, h, w, tiers = 4) {
  const trunkH = h * 0.08;
  const trunkHalf = Math.max(1, w * 0.06);
  const top = base - h;
  const body = h - trunkH;
  const right = [];
  for (let i = 1; i <= tiers; i++) {
    const y = top + (body * i) / tiers;
    const half = (w / 2) * (0.38 + 0.62 * (i / tiers));
    right.push([half, y]);
    if (i < tiers) right.push([half * 0.42, y - body * 0.035]);
  }
  const bodyBottom = right[right.length - 1][1];
  const pts = [
    [cx, top],
    ...right.map(([dx, y]) => [cx + dx, y]),
    [cx + trunkHalf, bodyBottom],
    [cx + trunkHalf, base],
    [cx - trunkHalf, base],
    [cx - trunkHalf, bodyBottom],
    ...right.slice().reverse().map(([dx, y]) => [cx - dx, y]),
  ];
  return `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`;
}

export function treeCluster(seed, count, { width = 600, height = 300, minH = 0.45, maxH = 0.95 } = {}) {
  const rand = mulberry32(seed);
  const trees = [];
  for (let i = 0; i < count; i++) {
    const h = height * (minH + (maxH - minH) * rand());
    const x = width * (0.06 + 0.88 * ((i + 0.2 + rand() * 0.6) / count));
    trees.push({ x, h, w: h * (0.46 + rand() * 0.1) });
  }
  return trees.sort((a, b) => a.h - b.h).map((t) => treePath(t.x, height, t.h, t.w));
}

export function lightsLayout(width, spacing = BULB_SPACING) {
  const count = Math.max(2, Math.ceil(width / spacing) + 1);
  const span = spacing * SWAG_BULBS;
  const bulbs = [];
  for (let i = 0; i < count; i++) {
    const x = spacing * (i + 0.5);
    const t = (x % span) / span;
    const y = SWAG_TOP + 4 * SWAG_DEPTH * t * (1 - t);
    const slope = (4 * SWAG_DEPTH * (1 - 2 * t)) / span;
    const tilt = (i % 2 ? 7 : -7) + (Math.atan(slope) * 180) / Math.PI;
    bulbs.push({ x: r1(x), y: r1(y), tilt: r1(tilt), colour: BULB_COLOURS[i % BULB_COLOURS.length], index: i });
  }
  const swags = Math.ceil((count * spacing) / span);
  let wire = `M0 ${SWAG_TOP}`;
  for (let s = 0; s < swags; s++) {
    const x0 = s * span;
    wire += `Q${x0 + span / 2} ${SWAG_TOP + 2 * SWAG_DEPTH} ${x0 + span} ${SWAG_TOP}`;
  }
  return { bulbs, wire, width: swags * span };
}

export function snowTile(seed, size, count, [rMin, rMax], [oMin, oMax]) {
  const rand = mulberry32(seed);
  let circles = '';
  for (let i = 0; i < count; i++) {
    const r = rMin + (rMax - rMin) * rand();
    const x = r + (size - 2 * r) * rand();
    const y = r + (size - 2 * r) * rand();
    const o = oMin + (oMax - oMin) * rand();
    circles += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill-opacity="${r1(o)}"/>`;
  }
  const svg = `<svg xmlns="${SVG_NS}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><g fill="#fff">${circles}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const SNOW_LAYERS = [
  { name: 'far', seed: 11, size: 240, count: 34, r: [0.7, 1.3], o: [0.45, 0.8], seconds: 30, sway: 9 },
  { name: 'mid', seed: 23, size: 360, count: 26, r: [1.3, 2.1], o: [0.55, 0.9], seconds: 20, sway: 7 },
  { name: 'near', seed: 37, size: 520, count: 14, r: [2.1, 3.2], o: [0.6, 0.95], seconds: 13, sway: 5 },
];

const HILLS = {
  back: 'M0 118C180 72 340 92 520 110C700 128 860 70 1060 84C1260 98 1420 58 1600 88L1600 300L0 300Z',
  mid: 'M0 172C160 140 330 150 500 168C690 190 820 150 1010 157C1200 164 1380 138 1600 158L1600 300L0 300Z',
  front: 'M0 232C220 204 420 214 640 230C860 247 1040 212 1240 219C1400 225 1500 213 1600 220L1600 300L0 300Z',
};

function hillSvg(layer) {
  return `<svg class="xmas-hill xmas-hill-${layer}" viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true">`
    + `<defs><linearGradient id="xmas-hill-${layer}-fill" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" class="xmas-stop-top"/><stop offset="1" class="xmas-stop-bottom"/></linearGradient></defs>`
    + `<path d="${HILLS[layer]}" fill="url(#xmas-hill-${layer}-fill)"/></svg>`;
}

function treesSvg(side, depth, seed, count) {
  const paths = treeCluster(seed, count, depth === 'back' ? { minH: 0.35, maxH: 0.7 } : {});
  const align = side === 'left' ? 'xMinYMax' : 'xMaxYMax';
  return `<svg class="xmas-trees xmas-trees-${depth} xmas-trees-${side}" viewBox="0 0 600 300" preserveAspectRatio="${align} meet" aria-hidden="true">`
    + paths.map((d) => `<path d="${d}"/>`).join('') + '</svg>';
}

function reindeer(x, y, delay) {
  return `<g class="xmas-deer" transform="translate(${x} ${y})"><g class="xmas-bob" style="animation-delay:${delay}s">`
    + '<path class="xmas-antler" d="M24 -22l-3 -11M22.5 -28l-6 -3M23.6 -25l5 -6M27 -22l1 -10M27.6 -27l5 -3"/>'
    + '<path class="xmas-leg" d="M13 4l13 9M9 6l9 12M-12 5l-14 7M-8 6l-11 11"/>'
    + '<ellipse class="xmas-fur" cx="0" cy="0" rx="20" ry="9"/>'
    + '<path class="xmas-fur" d="M11 -6L21 -21L28 -20L19 -1Z"/>'
    + '<ellipse class="xmas-fur" cx="29" cy="-20" rx="7.5" ry="4.5" transform="rotate(18 29 -20)"/>'
    + '<path class="xmas-fur" d="M22 -24l-5 -4l6 1Z"/>'
    + '<ellipse class="xmas-tail" cx="-20" cy="-4" rx="3.5" ry="2.5"/>'
    + '</g></g>';
}

const SANTA_SVG = `<svg class="xmas-team" viewBox="-40 0 460 120" aria-hidden="true">`
  + '<g class="xmas-sparkles"><circle cx="-30" cy="92" r="1.6"/><circle cx="-14" cy="84" r="2.2"/><circle cx="-4" cy="98" r="1.3"/><circle cx="-24" cy="104" r="1.1"/></g>'
  + '<path class="xmas-reins" d="M98 46Q210 78 372 38"/>'
  + reindeer(178, 64, 0) + reindeer(238, 60, -0.25) + reindeer(298, 56, -0.5) + reindeer(358, 52, -0.75)
  + '<g class="xmas-sleigh"><g class="xmas-bob" style="animation-delay:0.2s">'
  + '<ellipse class="xmas-sack" cx="30" cy="46" rx="15" ry="17"/>'
  + '<rect class="xmas-gift-a" x="20" y="24" width="10" height="9" rx="1"/><rect class="xmas-gift-b" x="31" y="27" width="8" height="8" rx="1"/>'
  + '<circle class="xmas-suit" cx="62" cy="50" r="16"/>'
  + '<path class="xmas-suit" d="M72 46L96 40" stroke-width="7" stroke-linecap="round"/>'
  + '<circle class="xmas-mitten" cx="98" cy="40" r="4"/>'
  + '<circle class="xmas-face" cx="67" cy="27" r="8"/>'
  + '<ellipse class="xmas-beard" cx="69" cy="34" rx="8" ry="7"/>'
  + '<path class="xmas-hat" d="M58 23C59 11 72 7 82 15L86 24L80 21L75 19Z"/>'
  + '<rect class="xmas-fur-trim" x="57" y="19" width="19" height="5" rx="2.5"/>'
  + '<circle class="xmas-fur-trim" cx="86" cy="24" r="3"/>'
  + '<path class="xmas-body" d="M6 30C2 30 2 40 6 48C10 74 22 86 46 86L106 86C118 86 124 76 118 66L110 56L40 56L30 30Z"/>'
  + '<path class="xmas-trim" d="M30 30L40 56L110 56L118 66"/>'
  + '<path class="xmas-runner" d="M26 86V98M92 86V98M0 98H110C128 98 134 88 128 80"/>'
  + '</g></g></svg>';

function mountScene(doc, win) {
  const root = doc.createElement('div');
  root.id = 'christmas-scene';
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = ROOT_STYLE;

  const moon = doc.createElement('div');
  moon.className = 'xmas-moon';
  root.appendChild(moon);

  const snowLayer = (layer) => {
    const sway = doc.createElement('div');
    sway.className = `xmas-sway xmas-sway-${layer.name}`;
    sway.style.setProperty('--sway-s', `${layer.sway}s`);
    const fall = doc.createElement('div');
    fall.className = `xmas-snow xmas-snow-${layer.name}`;
    fall.style.setProperty('--tile', `${layer.size}px`);
    fall.style.setProperty('--fall-s', `${layer.seconds}s`);
    fall.style.backgroundImage = snowTile(layer.seed, layer.size, layer.count, layer.r, layer.o);
    sway.appendChild(fall);
    return sway;
  };
  root.appendChild(snowLayer(SNOW_LAYERS[0]));
  root.appendChild(snowLayer(SNOW_LAYERS[1]));

  const land = doc.createElement('div');
  land.className = 'xmas-land';
  land.innerHTML = hillSvg('back')
    + treesSvg('left', 'back', 5, 8) + treesSvg('right', 'back', 9, 8)
    + hillSvg('mid')
    + treesSvg('left', 'front', 3, 6) + treesSvg('right', 'front', 7, 6)
    + hillSvg('front');
  root.appendChild(land);

  root.appendChild(snowLayer(SNOW_LAYERS[2]));

  const lights = doc.createElement('div');
  lights.id = 'christmas-lights';
  lights.setAttribute('aria-hidden', 'true');
  lights.style.cssText = LIGHTS_STYLE;

  const santa = doc.createElement('div');
  santa.className = 'xmas-santa';
  const santaArc = doc.createElement('div');
  santaArc.className = 'xmas-santa-arc';
  santaArc.innerHTML = SANTA_SVG;
  santa.appendChild(santaArc);
  root.appendChild(santa);

  let lightsWidth = -1;
  const drawLights = () => {
    const width = win.innerWidth || doc.documentElement.clientWidth || 1280;
    if (width === lightsWidth) return;
    lightsWidth = width;
    const layout = lightsLayout(width);
    const wire = doc.createElementNS(SVG_NS, 'svg');
    wire.setAttribute('class', 'xmas-wire');
    wire.setAttribute('width', String(layout.width));
    wire.setAttribute('height', String(LIGHTS_HEIGHT));
    wire.setAttribute('viewBox', `0 0 ${layout.width} ${LIGHTS_HEIGHT}`);
    const path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', layout.wire);
    wire.appendChild(path);
    const bulbs = layout.bulbs.map((b) => {
      const bulb = doc.createElement('span');
      bulb.className = `xmas-bulb xmas-${b.colour}`;
      bulb.style.left = `${b.x}px`;
      bulb.style.top = `${b.y}px`;
      bulb.style.transform = `rotate(${b.tilt}deg)`;
      const group = BULB_COLOURS.indexOf(b.colour);
      const jitter = ((b.index * 37) % 11) / 20;
      bulb.style.setProperty('--tw-delay', `${-(group * 0.62 + jitter).toFixed(2)}s`);
      bulb.style.setProperty('--tw-s', `${(2.6 + (b.index % 3) * 0.35).toFixed(2)}s`);
      for (const part of ['cap', 'glass', 'lit']) {
        const el = doc.createElement('i');
        el.className = `xmas-${part}`;
        bulb.appendChild(el);
      }
      return bulb;
    });
    lights.replaceChildren(wire, ...bulbs);
  };
  drawLights();

  let resizeFrame = 0;
  const onResize = () => {
    if (resizeFrame) return;
    resizeFrame = win.requestAnimationFrame(() => { resizeFrame = 0; drawLights(); });
  };
  win.addEventListener('resize', onResize);

  const motion = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const still = () => Boolean(motion?.matches);
  const rand = Math.random;
  const between = ([lo, hi]) => lo + (hi - lo) * rand();

  let timer = 0;
  let nextAt = 0;
  let flying = false;
  let flights = 0;

  const schedule = (ms) => {
    win.clearTimeout(timer);
    nextAt = Date.now() + ms;
    timer = win.setTimeout(fly, ms);
  };
  const cancel = () => { win.clearTimeout(timer); timer = 0; };
  const land_ = () => {
    flying = false;
    santa.classList.remove('xmas-flying', 'xmas-rtl');
  };
  function fly() {
    timer = 0;
    if (doc.hidden || still()) return;
    flying = true;
    flights += 1;
    santa.style.setProperty('--fly-top', `${Math.round(between([12, 34]))}vh`);
    santa.style.setProperty('--fly-s', `${Math.round(between([14, 19]))}s`);
    santa.classList.remove('xmas-flying');
    santa.classList.toggle('xmas-rtl', flights % 2 === 0);
    void santa.offsetWidth;
    santa.classList.add('xmas-flying');
  }
  const onFlightEnd = (event) => {
    if (event.target !== santa) return;
    land_();
    schedule(between(FLIGHT_GAP_MS));
  };
  santa.addEventListener('animationend', onFlightEnd);

  const layers = [root, lights];
  const setState = (name, on) => { for (const layer of layers) layer.classList.toggle(name, on); };

  const onVisibility = () => {
    setState('xmas-paused', Boolean(doc.hidden));
    if (doc.hidden) { cancel(); return; }
    if (flying || still() || timer) return;
    schedule(nextAt && nextAt > Date.now() ? nextAt - Date.now() : between([5_000, 15_000]));
  };
  doc.addEventListener('visibilitychange', onVisibility);

  const onMotion = () => {
    setState('xmas-still', still());
    if (still()) { cancel(); land_(); } else if (!timer && !flying && !doc.hidden) schedule(between(FIRST_FLIGHT_MS));
  };
  motion?.addEventListener?.('change', onMotion);

  setState('xmas-still', still());
  setState('xmas-paused', Boolean(doc.hidden));
  if (!still() && !doc.hidden) schedule(between(FIRST_FLIGHT_MS));

  doc.body.appendChild(root);
  doc.body.appendChild(lights);

  return {
    destroy() {
      cancel();
      if (resizeFrame) win.cancelAnimationFrame(resizeFrame);
      win.removeEventListener('resize', onResize);
      doc.removeEventListener('visibilitychange', onVisibility);
      motion?.removeEventListener?.('change', onMotion);
      santa.removeEventListener('animationend', onFlightEnd);
      root.remove();
      lights.remove();
    },
  };
}

function createController(api, doc, win) {
  let scene = null;
  const active = () => doc.body?.style.getPropertyValue(SENTINEL).trim() === 'on';
  const sync = () => {
    if (active()) {
      if (!scene) scene = mountScene(doc, win);
    } else if (scene) {
      scene.destroy();
      scene = null;
    }
  };
  const unsubscribe = typeof api?.onThemeChange === 'function' ? api.onThemeChange(sync) : () => {};
  const observer = new win.MutationObserver(sync);
  observer.observe(doc.body, { attributes: true, attributeFilter: ['style'] });
  sync();
  return {
    dispose() {
      unsubscribe();
      observer.disconnect();
      scene?.destroy();
      scene = null;
    },
  };
}
