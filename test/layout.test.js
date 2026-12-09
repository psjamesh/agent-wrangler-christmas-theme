import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ext, { BULB_COLOURS, BULB_SPACING, SWAG_DEPTH, SWAG_TOP, lightsLayout, snowTile, treeCluster, treePath } from '../public/index.js';
import manifest from '../index.js';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const theme = JSON.parse(fs.readFileSync(new URL('../styles/christmas/theme.json', import.meta.url), 'utf8'));

test('package.json and the manifest agree', () => {
  const w = pkg.wranglerExtension;
  for (const key of ['id', 'label', 'description', 'author', 'boardApi']) assert.equal(manifest[key], w[key], key);
  assert.deepEqual(manifest.engines, w.engines);
  assert.deepEqual(manifest.requires, w.requires);
  assert.deepEqual(manifest.board, { themes: 'styles', client: 'public/index.js', styles: 'public/styles.css' });
  assert.equal(typeof ext.register, 'function');
});

test('theme.json is a valid dark theme that switches the scene on', () => {
  assert.equal(theme.base, 'dark');
  assert.equal(typeof theme.name, 'string');
  assert.equal(typeof theme.icon, 'string');
  assert.equal(theme.colors['christmas-scene'], 'on');
  assert.match(theme.background, /gradient/);
});

test('treePath draws a closed outline standing on its base', () => {
  const d = treePath(100, 300, 200, 90);
  assert.match(d, /^M100 100L/);
  assert.ok(d.endsWith('Z'));
  const ys = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]));
  assert.equal(Math.min(...ys), 100);
  assert.equal(Math.max(...ys), 300);
});

test('treeCluster is deterministic for a seed', () => {
  assert.deepEqual(treeCluster(3, 6), treeCluster(3, 6));
  assert.notDeepEqual(treeCluster(3, 6), treeCluster(4, 6));
  assert.equal(treeCluster(3, 6).length, 6);
});

test('lightsLayout covers the width and cycles every colour', () => {
  for (const width of [320, 1280, 2560]) {
    const { bulbs, width: wireWidth } = lightsLayout(width);
    assert.ok(bulbs.at(-1).x >= width - BULB_SPACING, `last bulb reaches the edge at ${width}`);
    assert.ok(wireWidth >= width);
    for (const b of bulbs) assert.ok(b.y >= SWAG_TOP && b.y <= SWAG_TOP + SWAG_DEPTH, `bulb hangs below the wire at ${b.y}`);
  }
  const colours = new Set(lightsLayout(1280).bulbs.map((b) => b.colour));
  assert.deepEqual([...colours].sort(), [...BULB_COLOURS].sort());
});

test('snowTile keeps every flake inside the tile so the pattern wraps cleanly', () => {
  const url = snowTile(11, 240, 40, [1, 3], [0.5, 1]);
  const svg = decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2));
  const circles = [...svg.matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
  assert.equal(circles.length, 40);
  for (const [x, y, r] of circles) {
    assert.ok(x - r >= -0.1 && x + r <= 240.1);
    assert.ok(y - r >= -0.1 && y + r <= 240.1);
  }
});
