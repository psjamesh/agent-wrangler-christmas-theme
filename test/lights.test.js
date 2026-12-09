import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDom, flush } from './fake-dom.js';
import { LIGHTS_HEIGHT, LIGHTS_Z, SWAG_DEPTH, SWAG_TOP, attach } from '../public/index.js';

const css = fs.readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');

beforeEach(() => { delete globalThis[Symbol.for('agent-wrangler.christmas-theme')]; });

function start({ reduced = false } = {}) {
  const dom = fakeDom();
  const motion = { matches: reduced, listeners: new Set(), addEventListener(_t, fn) { this.listeners.add(fn); }, removeEventListener(_t, fn) { this.listeners.delete(fn); } };
  dom.win.matchMedia = () => motion;
  const link = dom.doc.createElement('link');
  link.dataset.ext = 'christmas-theme';
  dom.doc.head.appendChild(link);
  dom.doc.body.style.setProperty('--christmas-scene', 'on');
  const live = attach({ onThemeChange: () => () => {} }, dom.doc, dom.win);
  const scene = dom.doc.querySelector('div#christmas-scene');
  const lights = dom.doc.querySelector('div#christmas-lights');
  return { dom, motion, link, live, scene, lights };
}

const descendants = (node) => node.children.flatMap((c) => [c, ...descendants(c)]);

test('the lights are their own layer above the board while the rest of the scene stays behind', () => {
  const { dom, scene, lights } = start();
  assert.equal(lights.parentNode, dom.doc.body);
  assert.ok(!descendants(scene).includes(lights));
  assert.match(scene.style.cssText, /z-index:-1;/);
  assert.match(lights.style.cssText, new RegExp(`z-index:${LIGHTS_Z};`));
  assert.equal(LIGHTS_Z, 2147483647);
  assert.match(lights.style.cssText, /position:fixed;/);
  assert.match(lights.style.cssText, /pointer-events:none;/);
  assert.equal(lights.getAttribute('aria-hidden'), 'true');
  const height = Number(/height:(\d+)px/.exec(lights.style.cssText)[1]);
  assert.equal(height, LIGHTS_HEIGHT);
  assert.ok(height > 34 && height <= 80, `the lights hang onto the page without covering the board (${height}px)`);
  assert.ok(height >= SWAG_TOP + SWAG_DEPTH + 35, 'the deepest bulb and its glow fit inside the layer');
  const wire = lights.children.find((c) => c.getAttribute?.('class') === 'xmas-wire');
  assert.equal(wire.getAttribute('height'), String(LIGHTS_HEIGHT));
  assert.ok(lights.children.filter((c) => c.className?.startsWith?.('xmas-bulb')).length > 10);
  assert.ok(!descendants(scene).some((c) => String(c.className).startsWith('xmas-bulb')));
});

test('the bulbs are full size and the wire droops in deep swags', () => {
  const bulb = /#christmas-lights \.xmas-bulb \{([^}]*)\}/.exec(css)[1];
  const scale = /scale:\s*([\d.]+)/.exec(bulb);
  assert.ok(!scale || Number(scale[1]) >= 0.9, `bulbs are bigger than the old 66% (${scale?.[1] ?? 1})`);
  assert.ok(SWAG_DEPTH >= 18, `swags droop well below the anchors (${SWAG_DEPTH}px)`);
});

test('the stylesheet keeps the lights translucent and click-through', () => {
  assert.match(css, /#christmas-lights,\s*\n#christmas-lights \* \{\s*\n\s*pointer-events: none;/);
  const opacity = Number(/#christmas-lights \{\s*\n\s*opacity: ([\d.]+);/.exec(css)[1]);
  assert.ok(opacity > 0.5 && opacity < 1, `bulbs are slightly translucent (${opacity})`);
  assert.match(css, /#christmas-lights\.xmas-paused \*/);
  assert.match(css, /#christmas-lights\.xmas-still \.xmas-lit/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^}]*#christmas-lights \.xmas-lit/);
});

test('hiding the tab pauses the lights with the scene', () => {
  const { dom, scene, lights } = start();
  assert.equal(lights.classList.contains('xmas-paused'), false);
  dom.doc.hidden = true;
  dom.doc.dispatch('visibilitychange');
  assert.equal(lights.classList.contains('xmas-paused'), true);
  assert.equal(scene.classList.contains('xmas-paused'), true);
  dom.doc.hidden = false;
  dom.doc.dispatch('visibilitychange');
  assert.equal(lights.classList.contains('xmas-paused'), false);
});

test('reduced motion keeps the lights still, and follows the setting when it changes', () => {
  const { lights, motion } = start({ reduced: true });
  assert.equal(lights.classList.contains('xmas-still'), true);
  motion.matches = false;
  for (const fn of motion.listeners) fn();
  assert.equal(lights.classList.contains('xmas-still'), false);
});

test('switching theme or unloading the extension removes the lights layer', async () => {
  const first = start();
  first.dom.doc.body.style.removeProperty('--christmas-scene');
  await flush();
  assert.equal(first.dom.counts().lights, 0);
  first.dom.doc.body.style.setProperty('--christmas-scene', 'on');
  await flush();
  assert.equal(first.dom.counts().lights, 1);

  first.link.remove();
  await flush();
  assert.deepEqual(first.dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });
});
