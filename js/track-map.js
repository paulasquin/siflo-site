// The drawing of /t: the line, every point of it, in a frame of its own, then on a tap the map behind it. The map is Siflo's own
// vector tiles (docs/protocol.md, "Map of the area", in the app repository): the OpenStreetMap basemap and the contour lines, in
// the colours of the app's (map-style/style.json there).

// The frame's height for a width of 1, its margin, and the width its tiles are chosen for: whatever the window, the same tiles.
const TALL = 2 / 3, MARGIN = .08, WIDE = 640;

// A frame of the world (0 to 1 each way, Web Mercator) around [lines] of [latitude, longitude] points.
export function frame(lines) {
  // Across the 180th meridian, on from the point before.
  let before = lines[0][0][1];
  const drawn = lines.map(line => line.map(([lat, lon]) => {
    before = lon + 360 * Math.round((before - lon) / 360);
    const s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180);
    return [before / 360 + .5, .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
  }));
  let [w, n, e, s] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of drawn) for (const [x, y] of line) { w = Math.min(w, x); e = Math.max(e, x); n = Math.min(n, y); s = Math.max(s, y); }
  // No closer than about 500 m across.
  const span = Math.max((e - w) / (1 - 2 * MARGIN), (s - n) / (TALL - 2 * MARGIN), 1.8e-5);
  return { x: (w + e - span) / 2, y: (n + s - span * TALL) / 2, span, drawn };
}

export function draw(canvas, view, { start, finish, tiles, lang }) {
  const width = canvas.clientWidth, dots = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(width * dots);
  canvas.height = Math.round(width * TALL * dots);
  const c = canvas.getContext('2d');
  c.scale(dots, dots);
  c.lineJoin = c.lineCap = 'round';
  if (tiles) drawTiles(c, view, tiles, width, lang);
  const at = ([x, y]) => [(x - view.x) / view.span * width, (y - view.y) / view.span * width];
  const path = new Path2D();
  for (const line of view.drawn) line.forEach((p, i) => {
    path[i ? 'lineTo' : 'moveTo'](...at(p));
    if (line.length === 1) path.lineTo(...at(p));
  });
  const dark = !tiles && matchMedia('(prefers-color-scheme: dark)').matches;
  c.strokeStyle = dark ? '#17130f' : '#fff'; c.lineWidth = 6.5; c.stroke(path);
  c.strokeStyle = dark ? '#6db3ff' : '#1565c0'; c.lineWidth = 3.4; c.stroke(path);
  c.strokeStyle = '#fff'; c.lineWidth = 1.6;
  if (finish) {
    const [x, y] = at(view.drawn.at(-1).at(-1));
    c.fillStyle = '#6b4f3a';
    c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 7, y + 4); c.lineTo(x - 7, y + 4); c.closePath(); c.fill(); c.stroke();
  }
  if (start) {
    const [x, y] = at(start);
    c.fillStyle = '#2e7d32';
    c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.stroke();
  }
}

// The world's place of the point of [lines] that is [point].
export function placeOf(view, lines, point) {
  for (let i = 0; i < lines.length; i++) { const j = lines[i].indexOf(point); if (j >= 0) return view.drawn[i][j]; }
  return null;
}

// --- The map behind ---

const covering = (view, z) => {
  const n = 2 ** z, out = [];
  for (let y = Math.max(0, Math.floor(view.y * n)); y <= Math.min(n - 1, Math.floor((view.y + view.span * TALL) * n)); y++) {
    for (let x = Math.floor(view.x * n); x <= Math.floor((view.x + view.span) * n); x++) out.push({ z, x, y });
  }
  return out;
};

// The tiles of the frame from the first server that gives them; throws when none does. The contour lines come apart: a server
// may have none, and the map goes without.
export async function fetchTiles(view, servers) {
  const z = Math.max(0, Math.min(15, Math.floor(Math.log2(WIDE / view.span / 256))));
  const [base, contours] = await Promise.all([tilesOf(0, covering(view, z), servers), z < 11 ? [] : tilesOf(1, covering(view, Math.max(12, z)), servers).catch(() => [])]);
  return { z, base, contours };
}

async function tilesOf(set, wanted, servers) {
  for (const server of servers) {
    try {
      // The area in the body, never in an address; as plain text, a request the browser sends without asking first.
      const answer = await fetch(`${server}/v1/tiles`, { method: 'POST', body: JSON.stringify({ tiles: wanted.map(t => [set, t.z, (t.x % 2 ** t.z + 2 ** t.z) % 2 ** t.z, t.y]) }),
        headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
      if (!answer.ok) continue;
      const bytes = new Uint8Array(await answer.arrayBuffer()), sizes = new DataView(bytes.buffer);
      let at = 0;
      return await Promise.all(wanted.map(async t => {
        const size = sizes.getUint32(at);
        const tile = bytes.subarray(at + 4, at += 4 + size);
        return { ...t, layers: size ? readTile(await gunzip(tile)) : {} };
      }));
    } catch (e) {}
  }
  throw new Error('no tiles');
}

const gunzip = async bytes => bytes[0] === 0x1f ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : bytes;

// The fields of a protobuf message: [number, value], a varint as a number, the rest as bytes.
function* fields(bytes) {
  let i = 0;
  const varint = () => { let v = 0, unit = 1, b; do { b = bytes[i++]; v += (b & 127) * unit; unit *= 128; } while (b > 127); return v; };
  while (i < bytes.length) {
    const key = varint(), wire = key & 7;
    if (wire === 0) { yield [key >> 3, varint()]; continue; }
    const size = wire === 2 ? varint() : wire === 1 ? 8 : 4;
    yield [key >> 3, bytes.subarray(i, i += size)];
  }
}

function packed(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length;) { let v = 0, unit = 1, b; do { b = bytes[i++]; v += (b & 127) * unit; unit *= 128; } while (b > 127); out.push(v); }
  return out;
}

const plain = new TextDecoder();
function value(bytes) {
  for (const [n, v] of fields(bytes)) {
    if (n === 1) return plain.decode(v);
    if (n === 2 || n === 3) { const d = new DataView(v.buffer, v.byteOffset, v.length); return n === 2 ? d.getFloat32(0, true) : d.getFloat64(0, true); }
    return n === 6 ? (v % 2 ? -(v + 1) / 2 : v / 2) : v;
  }
}

// A vector tile (Mapbox Vector Tile 2): its layers by name, each a list of features {type, props, rings}, from 0 to 1 across the tile.
export function readTile(bytes) {
  const layers = {};
  for (const [n, layer] of fields(bytes)) {
    if (n !== 3) continue;
    const keys = [], values = [], features = [];
    let name = '', extent = 4096;
    for (const [m, v] of fields(layer)) {
      if (m === 1) name = plain.decode(v);
      else if (m === 2) features.push(v);
      else if (m === 3) keys.push(plain.decode(v));
      else if (m === 4) values.push(value(v));
      else if (m === 5) extent = v;
    }
    layers[name] = features.map(f => {
      let type = 0, tags = [], geometry = [];
      for (const [m, v] of fields(f)) if (m === 2) tags = packed(v); else if (m === 3) type = v; else if (m === 4) geometry = packed(v);
      const props = {}, rings = [];
      for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = values[tags[i + 1]];
      for (let i = 0, x = 0, y = 0; i < geometry.length;) {
        const command = geometry[i] & 7, count = geometry[i++] >> 3;
        if (command === 7) { rings.at(-1)?.push(rings.at(-1)[0]); continue; }
        for (let k = 0; k < count; k++) {
          x += (geometry[i] >>> 1) ^ -(geometry[i++] & 1);
          y += (geometry[i] >>> 1) ^ -(geometry[i++] & 1);
          if (command === 1) rings.push([]);
          rings.at(-1).push([x / extent, y / extent]);
        }
      }
      return { type, props, rings };
    });
  }
  return layers;
}

const kinds = (...k) => p => k.includes(p.kind);
const fast = p => p.kind === 'highway' || /^(trunk|motorway)/.test(p.kind_detail);
const smooth = (z, ...stops) => {
  const i = stops.findIndex(([at]) => z < at);
  if (i === 0) return stops[0][1];
  if (i < 0) return stops.at(-1)[1];
  const [[z0, w0], [z1, w1]] = [stops[i - 1], stops[i]];
  return w0 + (w1 - w0) * (z - z0) / (z1 - z0);
};
const FILLS = [
  ['landuse', kinds('residential', 'commercial', 'industrial', 'school', 'hospital', 'university', 'railway'), '#ebe7e1'],
  ['landuse', kinds('grassland', 'grass', 'meadow', 'park', 'garden', 'pitch', 'golf_course', 'recreation_ground', 'farmland'), '#e4edcd'],
  ['landuse', kinds('scrub', 'heath'), '#dbe7c4'],
  ['landuse', kinds('forest', 'wood'), '#cfe3b4'],
  ['landuse', kinds('bare_rock', 'scree', 'sand', 'quarry'), '#e3e0da'],
  ['landuse', kinds('glacier'), '#f5fafd'],
  ['landuse', kinds('wetland'), '#d6e9e0'],
  ['water', () => true, '#a9d1e8'],
];
const CONTOURS = [
  ['contours', p => !p.idx, '#c9a98399', z => z < 12 ? 0 : smooth(z, [12, .4], [15, .7])],
  ['contours', p => p.idx, '#b38b5d', z => smooth(z, [11, .5], [12, .8], [15, 1.2])],
];
const LINES = [
  ['water', kinds('stream', 'ditch', 'drain'), '#5d9fd3', z => z < 11 ? 0 : smooth(z, [11, .5], [15, 1.2])],
  ['water', kinds('river', 'canal'), '#5d9fd3', z => smooth(z, [8, 1], [14, 2.5])],
  ['boundaries', kinds('country', 'region'), '#9b8fb0', () => 1.2, [4, 2, 1, 2]],
  ['roads', p => p.kind === 'path' && p.kind_detail === 'track', '#8a5a2b', z => z < 12 ? 0 : smooth(z, [12, 1], [15, 2]), [4, 1.5]],
  ['roads', p => p.kind === 'path' && !['track', 'steps', 'sidewalk', 'crossing', 'corridor'].includes(p.kind_detail), '#b3472a', z => z < 12 ? 0 : smooth(z, [12, .8], [15, 1.6]), [2.5, 1.5]],
  ['roads', kinds('rail'), '#9a9a9a', () => 1.2, [3, 3]],
  ['roads', kinds('aerialway'), '#555', z => z < 12 ? 0 : 1],
  ['roads', p => p.kind === 'minor_road', '#c8c2b8', z => smooth(z, [12, 2.3], [15, 5.5])],
  ['roads', p => p.kind === 'minor_road', '#fff', z => smooth(z, [12, .8], [15, 4])],
  ['roads', p => p.kind === 'major_road' && !fast(p), '#d8b75a', z => smooth(z, [8, 2.3], [14, 5.5])],
  ['roads', p => p.kind === 'major_road' && !fast(p), '#fbe7a1', z => smooth(z, [8, .8], [14, 4])],
  ['roads', fast, '#d39a4a', z => smooth(z, [6, 2.3], [14, 6.5])],
  ['roads', fast, '#f7c27a', z => smooth(z, [6, .8], [14, 5])],
];

function drawTiles(c, view, { base, contours }, width, lang) {
  const zoom = Math.log2(width / view.span / 512);
  const box = t => { const side = width / view.span / 2 ** t.z; return [(t.x / 2 ** t.z - view.x) / view.span * width, (t.y / 2 ** t.z - view.y) / view.span * width, side]; };
  const each = (tiles, layer, type, wanted, then) => {
    for (const t of tiles) {
      const found = (t.layers[layer] ?? []).filter(f => f.type === type && wanted(f.props));
      if (!found.length) continue;
      const [x0, y0, side] = box(t), path = new Path2D();
      for (const f of found) for (const ring of f.rings) ring.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x0 + x * side, y0 + y * side));
      // Each tile holds a little of its neighbours: cut at its edge, a hair beyond so that no seam shows.
      c.save(); c.beginPath(); c.rect(x0 - .3, y0 - .3, side + .6, side + .6); c.clip();
      then(path);
      c.restore();
    }
  };
  const stroke = (tiles, [layer, wanted, colour, wide, dash]) => {
    const w = wide(zoom);
    if (!w) return;
    c.strokeStyle = colour; c.lineWidth = w; c.setLineDash((dash ?? []).map(d => d * w));
    c.lineCap = dash ? 'butt' : 'round';
    each(tiles, layer, 2, wanted, path => c.stroke(path));
  };
  c.fillStyle = '#f3f1ea';
  c.fillRect(0, 0, width, width * TALL);
  for (const [layer, wanted, colour] of FILLS) { c.fillStyle = colour; each(base, layer, 3, wanted, path => c.fill(path, 'evenodd')); }
  for (const l of CONTOURS) stroke(contours, l);
  for (const l of LINES) stroke(base, l);
  c.setLineDash([]); c.lineCap = 'round';
  drawNames(c, base, box, width, lang);
}

// The names of places and summits, the main ones first, none over another nor cut by the frame.
function drawNames(c, tiles, box, width, lang) {
  const names = [];
  for (const t of tiles) {
    const [x0, y0, side] = box(t);
    for (const [layer, wanted] of [['places', kinds('locality')], ['pois', kinds('peak', 'volcano', 'saddle')]]) {
      for (const f of (t.layers[layer] ?? []).filter(f => f.type === 1 && wanted(f.props))) {
        const [x, y] = f.rings[0][0], p = f.props, name = p['name:' + lang] || p.name;
        if (!name || x < 0 || y < 0 || x >= 1 || y >= 1) continue;
        const peak = layer === 'pois', ele = peak && parseFloat(p.elevation);
        names.push({ x: x0 + x * side, y: y0 + y * side, peak, name: ele ? `${name} ${Math.round(ele)}` : name, rank: peak ? 100 - (ele || 0) / 100 : -(p.population_rank || 0) });
      }
    }
  }
  names.sort((a, b) => a.rank - b.rank);
  const taken = [];
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#fff';
  for (const n of names) {
    c.font = `${n.peak ? 11 : 12}px -apple-system, system-ui, sans-serif`;
    const w = c.measureText(n.name).width / 2 + 4, y = n.y + (n.peak ? 11 : 0), box = [n.x - w, n.y - 8, n.x + w, y + 8];
    if (box[0] < 0 || box[1] < 0 || box[2] > width || box[3] > width * TALL || taken.some(o => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3])) continue;
    taken.push(box);
    if (taken.length > 24) break;
    if (n.peak) { c.fillStyle = '#6b4f3a'; c.beginPath(); c.moveTo(n.x, n.y - 4); c.lineTo(n.x + 4, n.y + 3); c.lineTo(n.x - 4, n.y + 3); c.fill(); }
    c.strokeText(n.name, n.x, y);
    c.fillStyle = n.peak ? '#4a3a2a' : '#333';
    c.fillText(n.name, n.x, y);
  }
}
