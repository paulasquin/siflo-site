// /t: what a link to a track holds and what the relays and the map server answer (docs/protocol.md, « Track links (D235) », in
// the app repository). No page in here: js/track.js shows it, tools/track_link.test.mjs checks it in node.
// The part after the # never leaves this file but for a file's id, which names it to the relays.

const MAX_FILE = 262144;
const SIZES = [4, 8, 16, 32, 64, 128, 256].map(kb => kb * 1024);
const HEADER = 37, NONCE = 12, TAG = 16;
const MAX_POINTS = 100000, MAX_GAPS = 1000, NAME_BYTES = 128, MAX_METRES = 500000;
const JOIN_M = 15;
const OSM_BASE = 10000000000n, CH_BASE = 100000000000n;
export const CREDIT_OSM = '© OpenStreetMap contributors (ODbL)', CREDIT_CH = '© swisstopo';
// `track_partial_suffix` in every language of the app (TrackGaps.SUFFIXES): the sender's words, never said twice.
const PARTIAL = ['partial line', 'tracé partiel', 'unvollständige Linie', 'trazado parcial', 'tracciato parziale', 'traçado parcial', 'traçat parcial',
  'onvolledige lijn', 'niepełna linia', 'nepopolna črta', 'неполная линия', 'неповна лінія', 'eksik çizgi', 'مسار جزئي', 'خط ناقص', 'မျဉ်းမပြည့်စုံ'];

const utf8 = new TextEncoder();
const text = bytes => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// Reads big-endian numbers and the track file's varints; throws past the end. A varint beyond 2^53 is rounded: every bound it is
// held against is far below.
class Reader {
  constructor(bytes) { this.bytes = bytes; this.at = 0; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length); }
  get left() { return this.bytes.length - this.at; }
  skip(n) { if (n > this.left) throw new RangeError('cut'); const at = this.at; this.at += n; return at; }
  take(n) { const at = this.skip(n); return this.bytes.subarray(at, at + n); }
  u8() { return this.bytes[this.skip(1)]; }
  u32() { return this.view.getUint32(this.skip(4)); }
  i32() { return this.view.getInt32(this.skip(4)); }
  i64() { return this.view.getBigInt64(this.skip(8)); }
  name() { const bytes = this.take(this.u8()); if (bytes.length > NAME_BYTES) throw new RangeError('name'); return text(bytes); }
  varint() {
    let v = 0;
    for (let i = 0, unit = 1; i < 10; i++, unit *= 128) {
      const b = this.u8();
      if (i === 9 && b > 1) break;
      v += (b & 127) * unit;
      if (b < 128) return v;
    }
    throw new RangeError('varint');
  }
  signed() { return unzigzag(this.varint()); }
}
const unzigzag = v => v % 2 ? -(v + 1) / 2 : v / 2;

function base64url(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null;
  const bytes = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  // The bits left over are zeros: one text for one link.
  const last = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(s.at(-1));
  return (s.length % 4 === 2 && last & 15) || (s.length % 4 === 3 && last & 3) ? null : bytes;
}

// What follows the #: {is: 'route' | 'track' | 'broken' | 'newer'}.
export function parseLink(fragment) {
  const kind = fragment[0];
  if (!kind) return { is: 'broken' };
  if (kind !== 'r' && kind !== 'k') return { is: 'newer' };
  const bytes = base64url(fragment.slice(1));
  if (!bytes) return { is: 'broken' };
  if (kind === 'k') return bytes.length === 48 ? { is: 'track', secret: bytes.slice(0, 32), id: bytes.slice(32) } : { is: 'broken' };
  try {
    const r = new Reader(bytes);
    const flags = r.u8(), number = r.i64(), metres = r.u32(), lat = r.i32(), lon = r.i32(), name = r.name();
    if (number < 0n || metres > MAX_METRES || Math.abs(lat) > 900000000 || Math.abs(lon) > 1800000000) return { is: 'broken' };
    return { is: 'route', number, metres, start: [lat / 1e7, lon / 1e7], name, guess: !!(flags & 1) };
  } catch (e) {
    return { is: 'broken' };
  }
}

export const today = () => Math.floor(Date.now() / 86400000);

// The file a relay gave for the link: {is: 'track', track, lastDay}, 'over', 'newer', 'broken', or 'other', not the link's file.
export async function openFile(file, link, day) {
  if (!SIZES.includes(file.length)) return { is: 'other' };
  const header = file.subarray(0, HEADER), sealed = file.subarray(HEADER);
  const id = (await sha256(concat(header, await sha256(sealed)))).subarray(0, 16);
  if (hex(id) !== hex(link.id)) return { is: 'other' };
  if (header[0] !== 1) return { is: 'newer' };
  const lastDay = new Reader(header.subarray(33)).u32();
  // A day's margin for the clocks.
  if (day > lastDay + 1) return { is: 'over' };
  const secret = await crypto.subtle.importKey('raw', link.secret, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: utf8.encode('siflo/track-link/key/v1') },
    secret, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  try {
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.subarray(0, NONCE), tagLength: TAG * 8,
      additionalData: concat(utf8.encode('siflo/track-link/file/v1'), header) }, key, sealed.subarray(NONCE)));
    const r = new Reader(plain);
    const track = readTrack(r.take(r.u32()));
    return track && r.take(r.left).every(b => b === 0) ? { is: 'track', track, lastDay } : { is: 'broken' };
  } catch (e) {
    return { is: 'broken' };
  }
}

// A TrackFile (core/ TrackFile.decode), without what a link's file never holds: times, named places, tapped points, a video's
// settings are read over. Null when malformed, or with fewer than 2 points, more than 100,000, or more than 1,000 gaps.
export function readTrack(bytes) {
  try {
    const r = new Reader(bytes);
    if (r.u8() !== 1) return null;
    const kind = r.u8(), flags = r.u8();
    if (flags & ~3) return null;
    const name = r.name();
    const n = r.varint();
    if (n < 2 || n > MAX_POINTS || n * 2 > r.left) return null;
    const points = [];
    let lat = 0, lon = 0, ele = 0;
    for (let i = 0; i < n; i++) {
      lat += r.signed();
      lon += r.signed();
      if (Math.abs(lat) > 900000000 || Math.abs(lon) > 1800000000) return null;
      const e = flags & 1 ? r.varint() : 0;
      if (e) {
        ele += unzigzag(e - 1);
        if (ele < -2147483648 || ele > 2147483647) return null;
      }
      if (flags & 2) r.varint();
      points.push({ lat, lon, ele: e && ele >= -5000 && ele <= 90000 ? ele : null, gap: false });
    }
    const place = () => { if (Math.abs(r.signed()) > 900000000 || Math.abs(r.signed()) > 1800000000) throw new RangeError('place'); };
    const waypoints = r.varint();
    if (waypoints > 1000 || waypoints * 3 > r.left) return null;
    for (let i = 0; i < waypoints; i++) { r.name(); place(); }
    const via = r.varint();
    if (via > 1000 || via * 2 > r.left) return null;
    for (let i = 0; i < via; i++) place();
    const extras = readExtras(r);
    const gaps = extras.has(2) ? readGaps(extras.get(2), n) : [];
    if (gaps.length > MAX_GAPS) return null;
    for (const i of gaps) points[i].gap = true;
    return { name, kind, points, endsHidden: extras.has(3) };
  } catch (e) {
    return null;
  }
}

// The first body of each tag; none at all when one is cut short, an unknown tag left alone.
function readExtras(r) {
  const out = new Map();
  try {
    while (r.left) {
      const tag = r.u8(), body = r.take(r.varint());
      if (!out.has(tag)) out.set(tag, body);
    }
    return out;
  } catch (e) {
    return new Map();
  }
}

// The index of the point after each gap; none when malformed.
function readGaps(body, n) {
  try {
    const r = new Reader(body), count = r.varint(), out = [];
    if (count >= n) return [];
    for (let i = 0, at = 0; i < count; i++) {
      const step = r.varint();
      if (step < 1 || step >= n - at) return [];
      out.push(at += step);
    }
    return out;
  } catch (e) {
    return [];
  }
}

// The https addresses of a signed list of this site (relays2.txt, maps2.txt), in its order. Its signature is the apps': here the
// list and this script come from the same place.
export const addresses = list => list.split('\n').map(l => l.trim()).filter(l => l.startsWith('https://')).map(l => l.replace(/\/+$/, ''));

// What [url] answers: {status, headers, bytes}; bytes is null past [most] of the status, the rest never read. Given up after [silence]
// ms without a byte, never while they still come. Nothing of the visitor goes with a request, and nothing of it stays in the browser's
// cache. No AbortSignal.timeout: it limits the whole time, and Safari has it from 16 on only.
export async function ask(url, most, { silence = 15000, ...how } = {}) {
  const stop = new AbortController();
  let timer;
  const heard = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), silence); };
  heard();
  try {
    const answer = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', ...how, signal: stop.signal });
    const reader = answer.body.getReader(), parts = [], { status, headers } = answer;
    for (let size = 0; ;) {
      heard();
      const { done, value } = await reader.read();
      if (done) return { status, headers, bytes: concat(...parts) };
      size += value.length;
      if (size > most(status)) { reader.cancel().catch(() => {}); return { status, headers, bytes: null }; }
      parts.push(value);
    }
  } finally {
    clearTimeout(timer);
  }
}

// What one relay says of the file: its bytes, 'cancelled', 'none' (it says itself that it does not have it), else 'unknown'.
async function askRelay(relay, id) {
  try {
    const { status, bytes } = await ask(`${relay}/v1/files/${hex(id)}`, status => status === 200 ? MAX_FILE : 1000);
    if (status === 200) return bytes ?? 'unknown';
    const said = status === 410 ? 'cancelled' : status === 404 ? 'none' : null;
    return said && bytes && JSON.parse(text(bytes))?.file === said ? said : 'unknown';
  } catch (e) {
    return 'unknown';
  }
}

// The link's track from the relays, asked in turn: openFile's answers, or 'failed', to try again: never « over » unless a relay said
// it, or all of them do not have the file.
export async function askRelays(link, relays, day = today()) {
  let missing = relays.length > 0;
  for (const relay of relays) {
    const answer = await askRelay(relay, link.id);
    if (answer === 'cancelled') return { is: 'over' };
    if (answer === 'none') continue;
    const opened = answer === 'unknown' ? { is: 'other' } : await openFile(answer, link, day);
    if (opened.is !== 'other') return opened;
    missing = false;
  }
  return { is: missing ? 'over' : 'failed' };
}

// The catalogue a route's number belongs to. Petzl's lines wait for the Foundation's agreement: the server is not even asked.
export function source(number) {
  if (number >= CH_BASE) return { id: 'ch', slices: 'skiroutes-ch', credit: CREDIT_CH };
  if (number >= OSM_BASE) return { id: 'osm', slices: 'skiroutes-osm', credit: CREDIT_OSM };
  return { id: 'petzl', slices: null };
}

// The catalogue's route behind the link, from the slice of 64 that holds it; null when the page has no line to show. The slice's
// number is all the server learns.
export async function askSlices(link, servers, wait = s => new Promise(done => setTimeout(done, s * 1000))) {
  const { slices } = source(link.number);
  if (!slices) return null;
  for (const server of servers) for (let tries = 0; tries < 4; tries++) {
    try {
      const { status, headers, bytes } = await ask(`${server}/v1/${slices}/slices/${link.number % 64n}`, () => 1 << 22);
      if (status === 503 && headers.get('Retry-After')) { await wait(Math.min(5, +headers.get('Retry-After') || 5)); continue; }
      if (status !== 200) break;
      return readRoute(JSON.parse(text(bytes)).routes[link.number]);
    } catch (e) {
      break;
    }
  }
  return null;
}

// A route of a slice (server/README.md, « Slices »), its points in degrees; null without its whole line.
export function readRoute(route) {
  if (!route?.parts?.length || !(route.len >= 0)) return null;
  const parts = route.parts.map(part => part.map(({ line }) => {
    const points = [];
    for (let i = 0, x = 0, y = 0; i + 1 < line.length; i += 2) {
      x += line[i];
      y += line[i + 1];
      points.push([Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** 24))) * 180 / Math.PI, x / 2 ** 24 * 360 - 180]);
    }
    return points;
  }));
  return parts.every(part => part.length && part.every(line => line.length > 1 && line.every(p => p.every(Number.isFinite)))) ? { ...route, parts } : null;
}

export function distance([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180, a = Math.sin((lat2 - lat1) * rad / 2), b = Math.sin((lon2 - lon1) * rad / 2);
  return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.min(1, a * a + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * b * b)));
}

// What the page shows of a track: its name without its credit, its lines, one for each part between its gaps, its points as they
// are; where it starts and finishes, unknown when its ends are hidden.
export function shownTrack(track) {
  const lines = [];
  let metres = 0, gap = 0;
  track.points.forEach((p, i) => {
    const at = [p.lat / 1e7, p.lon / 1e7, p.ele], before = lines.at(-1)?.at(-1);
    if (i && !p.gap) { metres += distance(before, at); lines.at(-1).push(at); return; }
    if (i) gap += distance(before, at);
    lines.push([at]);
  });
  const credit = [CREDIT_OSM, CREDIT_CH].find(c => track.name.includes(' · ' + c));
  return {
    name: uncredited(track.name, credit), credit, metres, lines, endsHidden: track.endsHidden, gaps: lines.length > 1 ? { count: lines.length - 1, metres: gap } : null,
    start: track.endsHidden ? null : lines[0][0], finish: track.endsHidden ? null : lines.at(-1).at(-1),
  };
}

function uncredited(name, credit) {
  if (!credit) return name;
  const end = ' · ' + credit, own = name.slice(0, name.indexOf(end));
  let cut = end.length;
  while (!own.endsWith(end.slice(0, cut))) cut--;
  return own.slice(0, own.length - cut);
}

// The name in a route's link, but the one the app writes for a route without any (SkiRoute.name): that one is no title.
export function sentName({ number, name }) {
  const id = source(number).id, object = number - OSM_BASE;
  return name === (id === 'ch' ? 'swisstopo' : id === 'osm' ? `OpenStreetMap ${object % 2n ? 'relation' : 'way'}/${object / 2n}` : '') ? '' : name;
}

// What the page shows of a catalogue route read by its [link]: the catalogue's name (as SkiRoute.name, a swisstopo route's summit first;
// empty for none, whatever the link says) and line. Its length is the catalogue's, but for a route that forks or whose source draws it
// both ways: that one is all its branches', so the link's, one way's, when it starts where the line does and is no longer than all of it;
// none for a guess, its ways not described. Such a route has no finish.
export function shownRoute(route, link, lang) {
  const lines = route.parts.flat();
  const plain = route.parts.every(part => part.every((line, i) => !i || distance(part[i - 1].at(-1), line[0]) <= JOIN_M));
  const ends = [lines[0][0], lines.at(-1).at(-1)];
  const start = link.guess ? null : lines.flatMap(l => [l[0], l.at(-1)]).find(p => distance(p, link.start) <= JOIN_M) ?? null;
  const all = lines.reduce((sum, l) => l.reduce((m, p, i) => i ? m + distance(l[i - 1], p) : m, sum), 0);
  // A way goes through each stretch once, and from one to the next.
  const longer = link.metres > all + JOIN_M * lines.length;
  return {
    name: [route.top, route['name_' + lang] || route.name].filter(Boolean).join(' · '), snowshoe: route.sn === 1, credit: source(link.number).credit,
    metres: plain ? route.len : start && !longer ? link.metres : null, lines, endsHidden: false, gaps: partsApart(route.parts),
    start, finish: plain && start === ends[0] && distance(...ends) > JOIN_M ? ends[1] : null, changed: plain || link.guess ? Math.abs(route.len - link.metres) > 1 : longer,
  };
}

// The parts of a route that touch nowhere, each measured from the nearest end of those before it.
function partsApart(parts) {
  if (parts.length < 2) return null;
  const ends = part => part.flatMap(l => [l[0], l.at(-1)]);
  const held = ends(parts[0]), left = parts.slice(1).map(ends);
  let metres = 0;
  while (left.length) {
    const far = left.map(part => Math.min(...part.flatMap(p => held.map(q => distance(p, q)))));
    const i = far.indexOf(Math.min(...far));
    metres += far[i];
    held.push(...left.splice(i, 1)[0]);
  }
  return { count: parts.length - 1, metres };
}

export function saysPartial(name) {
  return PARTIAL.includes(name.split(' · ').slice(1).at(-1));
}

// As the app writes a length: « 850 m », « 11.7 km ».
export function length(metres, decimal) {
  const m = Math.round(metres);
  return m < 1000 ? `${m} m` : (Math.floor((m + 50) / 100) / 10).toFixed(1).replace('.', decimal) + ' km';
}

// The GPX file of the points shown, a segment for each line. [partial] (« partial line ») ends its name, once, and is its
// description, when the ends are hidden or some of the line is missing.
export function gpx(shown, partial) {
  const xml = s => s.replace(/[^\t\n\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cut = shown.endsHidden || shown.gaps;
  const name = xml(cut && !saysPartial(shown.name) ? `${shown.name} · ${partial}`.replace(/^ · /, '') : shown.name);
  const point = ([lat, lon, ele]) => `    <trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}">${ele == null ? '' : `<ele>${(ele / 10).toFixed(1)}</ele>`}</trkpt>\n`;
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Siflo" xmlns="http://www.topografix.com/GPX/1/1">\n'
    + `  <metadata><name>${name}</name>${shown.credit ? `<desc>${xml(shown.credit)}</desc>` : ''}</metadata>\n`
    + `  <trk><name>${name}</name>${cut ? `<desc>${xml(partial)}</desc>` : ''}\n`
    + shown.lines.map(line => `  <trkseg>\n${line.map(point).join('')}  </trkseg>\n`).join('') + '  </trk>\n</gpx>\n';
}

export const fileName = name => (name.replace(/[^\p{L}\p{Nd} _-]/gu, '').trim() || 'track') + '.gpx';
