// The page of track links (/t) against docs/protocol.md, « Track links (D235) », of the app repository:
//     node --test tools/track_link.test.mjs
// tools/testdata/track-link-vectors.json is a copy of core/testdata/track-link-vectors.json there: keep both identical.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';
import * as T from '../js/track-link.js';
import { fetchTiles, frame, readTile } from '../js/track-map.js';

const root = new URL('..', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const vectors = JSON.parse(read('tools/testdata/track-link-vectors.json'));
const bytes = (s, how = 'hex') => new Uint8Array(Buffer.from(s, how));
const b64 = b => Buffer.from(b).toString('base64url');
const after = link => link.slice(link.indexOf('#') + 1);
const parse = link => T.parseLink(after(link));
const day = vectors.today;

// --- What the author's phone does, written apart from the page's code ---

const varint = v => { const out = []; for (v = BigInt(v); v > 127n; v >>= 7n) out.push(Number(v & 127n) | 128); return [...out, Number(v)]; };
const zigzag = v => varint(v < 0 ? -2n * BigInt(v) - 1n : 2n * BigInt(v));
const named = s => { const b = Buffer.from(s); return [b.length, ...b]; };
function trackBytes({ name = 'Lac Blanc', version = 1, kind = 0, flags = 0, points = [[1, 2], [3, 4]], count = points.length, tail = [0, 0], gaps, extras = [] } = {}) {
  let lat = 0, lon = 0;
  const line = points.flatMap(([a, b]) => { const p = [...zigzag(a - lat), ...zigzag(b - lon)]; lat = a; lon = b; return p; });
  const body = gaps && [...varint(gaps.length), ...gaps.flatMap((g, i) => varint(g - (gaps[i - 1] ?? 0)))];
  return Uint8Array.from([version, kind, flags, ...(typeof name === 'string' ? named(name) : name), ...varint(count), ...line, ...tail, ...(body ? [2, ...varint(body.length), ...body] : []), ...extras]);
}
const sha = async b => Buffer.from(await crypto.subtle.digest('SHA-256', b));
async function seal(content, { length = content.length, pad = 0, lastDay = day + 30, version = 1, size } = {}) {
  const [secret, nonce, one] = [32, 12, 32].map(n => crypto.getRandomValues(new Uint8Array(n)));
  size ??= [4, 8, 16, 32, 64, 128, 256].map(k => k * 1024).find(s => s >= content.length + 69);
  const header = Buffer.concat([Buffer.from([version]), one, Buffer.alloc(4)]);
  header.writeUInt32BE(lastDay, 33);
  const plain = Buffer.alloc(size - 65, pad);
  plain.writeUInt32BE(length);
  plain.set(content, 4);
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: Buffer.from('siflo/track-link/key/v1') }, base, 256);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const sealed = Buffer.concat([nonce, Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: Buffer.concat([Buffer.from('siflo/track-link/file/v1'), header]) }, key, plain))]);
  const id = new Uint8Array((await sha(Buffer.concat([header, await sha(sealed)]))).subarray(0, 16));
  return { file: new Uint8Array(Buffer.concat([header, sealed])), link: { is: 'track', secret, id } };
}
const opened = async (content, how) => { const { file, link } = await seal(content, how); return (await T.openFile(file, link, day)).is; };

// --- The link ---

test('the vectors’ routes', () => {
  for (const v of vectors.routes) {
    const link = parse(v.link);
    assert.deepEqual(link, { is: 'route', number: BigInt(v.number), metres: v.metres, start: [v.lat_e7 / 1e7, v.lon_e7 / 1e7], name: v.name, guess: v.guess });
  }
});

test('a link cut anywhere is incomplete, an unknown letter needs a newer version', () => {
  for (const { link } of [vectors.files[0], ...vectors.routes]) {
    const fragment = after(link);
    for (let n = 0; n < fragment.length; n++) assert.equal(T.parseLink(fragment.slice(0, n)).is, 'broken', fragment.slice(0, n));
  }
  const track = after(vectors.files[0].link);
  for (const bad of [track + 'AAAA', 'k' + 'é'.repeat(64), 'k' + '+'.repeat(64), track + '=', 'k%20']) assert.equal(T.parseLink(bad).is, 'broken', bad);
  for (const later of ['zAAAA', '1', 'K' + track.slice(1), '%C3%A9']) assert.equal(T.parseLink(later).is, 'newer', later);
});

const routeLink = ({ flags = 0, number = 1562n, metres = 5153, lat = 449200000, lon = 63600000, name = named('Mottet'), tail = [] } = {}) => {
  const b = Buffer.alloc(21);
  b.writeUInt8(flags); b.writeBigInt64BE(number, 1); b.writeUInt32BE(metres, 9); b.writeInt32BE(lat, 13); b.writeInt32BE(lon, 17);
  return T.parseLink('r' + b64(Buffer.concat([b, Buffer.from(name), Buffer.from(tail)])));
};

test('a route out of bounds is an incomplete link', () => {
  assert.equal(routeLink().is, 'route');
  assert.equal(routeLink({ metres: 500000 }).is, 'route');
  assert.equal(routeLink({ lat: -900000000, lon: 1800000000 }).is, 'route');
  assert.equal(routeLink({ name: named('é'.repeat(64)) }).name, 'é'.repeat(64));
  const bad = { metres: { metres: 500001 }, negative: { number: -1n }, north: { lat: 900000001 }, south: { lat: -900000001 }, east: { lon: 1800000001 }, west: { lon: -1800000001 },
    'a name over 128 bytes': { name: named('x'.repeat(129)) }, 'a name that is not UTF-8': { name: [2, 0xc3, 0x28] }, 'a name cut': { name: [5, 65] } };
  for (const [what, how] of Object.entries(bad)) assert.equal(routeLink(how).is, 'broken', what);
  // Bytes after the name are a later version's; a flag not known too.
  assert.deepEqual(routeLink({ tail: [1, 2, 3], flags: 2 }), routeLink());
  assert.equal(routeLink({ flags: 1 }).guess, true);
});

// --- The file ---

test('the vectors’ files', async () => {
  for (const v of vectors.files) {
    const link = parse(v.link);
    assert.equal(b64(link.secret), b64(bytes(v.secret)));
    assert.equal(b64(link.id), b64(bytes(v.id)));
    const o = await T.openFile(bytes(v.file, 'base64'), link, day);
    assert.equal(o.is, v.expect, v.case);
    if (v.expect !== 'track') continue;
    assert.equal(o.lastDay, v.last_day);
    assert.deepEqual(o.track, T.readTrack(bytes(v.track)));
  }
  const [gap, long] = vectors.files.map(v => T.readTrack(bytes(v.track)));
  assert.deepEqual([gap.name, gap.kind, gap.endsHidden], ['Dôme de Neige · tracé partiel', 0, true]);
  assert.deepEqual(gap.points.map(p => [p.lat, p.lon, p.ele, p.gap]), [[449200000, 63600000, 18740, false], [449200150, 63600301, 18755, false],
    [449200290, 63599900, null, false], [449260000, 63580000, 20010, true], [449260100, 63580020, 20004, false]]);
  assert.equal(long.points.length, 1500);
  long.points.forEach((p, i) => assert.deepEqual(p, { lat: 451800000 + 90 * i, lon: 57200000 - 70 * i + 40 * (i % 7), ele: 10000 + 3 * i - (i % 5), gap: false }));
});

test('the last day, and a day more for the clocks', async () => {
  const { file, link } = await seal(trackBytes(), { lastDay: day });
  assert.equal((await T.openFile(file, link, day + 1)).is, 'track');
  assert.equal((await T.openFile(file, link, day + 2)).is, 'over');
});

test('a file that is not the link’s', async () => {
  const { file, link } = await seal(trackBytes()), other = await seal(trackBytes());
  assert.equal((await T.openFile(other.file, link, day)).is, 'other');
  for (const at of [0, 1, 32, 33, 36, 37, 48, 49, 900, 4095]) {
    const changed = file.slice();
    changed[at] ^= 1;
    assert.equal((await T.openFile(changed, link, day)).is, 'other', `byte ${at}`);
  }
  for (const size of [0, 1, 4095, 4097, 5000]) assert.equal((await T.openFile(new Uint8Array(size), link, day)).is, 'other', `${size} bytes`);
  // A size that is none of the seven, its id right.
  const odd = await seal(trackBytes(), { size: 5000 });
  assert.equal((await T.openFile(odd.file, odd.link, day)).is, 'other');
});

test('the link’s file, which holds no track', async () => {
  const { file, link } = await seal(trackBytes());
  assert.equal((await T.openFile(file, { ...link, secret: new Uint8Array(32) }, day)).is, 'broken', 'another secret');
  assert.equal(await opened(trackBytes(), { version: 2 }), 'newer');
  assert.equal(await opened(trackBytes(), { version: 2, lastDay: 0 }), 'newer', 'its last day may be elsewhere');
  assert.equal(await opened(trackBytes(), { length: 4096 }), 'broken', 'a length that does not fit');
  assert.equal(await opened(trackBytes(), { length: 0xffffffff }), 'broken', 'a length that does not fit');
  assert.equal(await opened(trackBytes(), { pad: 1 }), 'broken', 'padding');
  const many = n => Array.from({ length: n }, (_, i) => [i % 2, i % 3]);
  assert.equal(await opened(trackBytes({ points: many(1) })), 'broken', 'one point');
  assert.equal(await opened(trackBytes({ points: [] })), 'broken', 'no point');
  assert.equal(await opened(trackBytes({ points: many(100000) })), 'track');
  assert.equal(await opened(trackBytes({ points: many(100001) })), 'broken', 'too many points');
  const gaps = n => Array.from({ length: n }, (_, i) => i + 1);
  assert.equal(await opened(trackBytes({ points: many(3000), gaps: gaps(1000) })), 'track');
  assert.equal(await opened(trackBytes({ points: many(3000), gaps: gaps(1001) })), 'broken', 'too many gaps');
});

test('a track file that is malformed', () => {
  assert.ok(T.readTrack(trackBytes()));
  const bad = {
    version: { version: 2 }, 'an unknown flag': { flags: 4 }, 'a name over 128 bytes': { name: 'x'.repeat(129) }, 'a name that is not UTF-8': { name: [2, 0xc3, 0x28] },
    'more points than bytes': { count: 90000 }, 'a count past 2^63': { count: 2n ** 64n - 1n }, north: { points: [[1, 2], [900000001, 0]] }, west: { points: [[1, 2], [0, -1800000001]] },
    'a step past 2^53': { points: [[1, 2], [2n ** 62n, 0]].map(p => p.map(Number)) }, 'too many places': { tail: [...varint(1001), 0] }, 'a place out of the world': { tail: [1, 1, 65, ...zigzag(900000001), 0, 0] },
    'too many tapped points': { tail: [0, ...varint(1001)] }, 'cut before its places': { tail: [] },
  };
  for (const [what, how] of Object.entries(bad)) assert.equal(T.readTrack(trackBytes(how)), null, what);
  const whole = trackBytes();
  for (let n = 0; n < whole.length; n++) assert.equal(T.readTrack(whole.slice(0, n)), null, `${n} bytes`);
  assert.equal(T.readTrack(Uint8Array.from([1, 0, 0, 0, 2, ...Array(11).fill(255), 0, 0, 0])), null, 'a varint with no end');
});

test('extras: an unknown one is left alone, a malformed one read as none, all dropped when one is cut', () => {
  const read = how => { const t = T.readTrack(trackBytes({ points: [[1, 1], [2, 2], [3, 3]], ...how })); return [t.points.map(p => p.gap).indexOf(true), t.endsHidden]; };
  assert.deepEqual(read({ gaps: [2], extras: [3, 0] }), [2, true]);
  assert.deepEqual(read({ extras: [9, 2, 1, 1, 3, 0] }), [-1, true]);
  for (const gaps of [[0], [3], [1, 1]]) assert.deepEqual(read({ gaps, extras: [3, 0] }), [-1, true]);
  assert.deepEqual(read({ gaps: [2], extras: [3, 0, 9, 5, 1] }), [-1, false]);
});

test('a time and an elevation out of range are read as none, the next ones still from them', () => {
  const t = T.readTrack(Uint8Array.from([1, 0, 3, 0, 3, 2, 2, ...varint(1n + 200000n), 0, 2, 2, ...varint(1n + 2n * 95000n - 1n), ...varint(12), 2, 2, 0, 0, 0, 0]));
  assert.deepEqual(t.points.map(p => p.ele), [null, 5000, null]);
});

// --- The relays ---

const json = (status, said) => new Response(JSON.stringify(said), { status });
async function asked(answers, { file, link }) {
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (url, how) => {
    seen.push([url, how]);
    const answer = answers[new URL(url).hostname];
    if (answer instanceof Error) throw answer;
    return answer === 'file' ? new Response(file) : answer();
  };
  try {
    return { ...await T.askRelays(link, Object.keys(answers).map(h => 'https://' + h), day), seen };
  } finally {
    globalThis.fetch = real;
  }
}
const none = () => json(404, { file: 'none' }), cancelled = () => json(410, { file: 'cancelled' });

test('what a relay’s answer is worth', async () => {
  const s = await seal(trackBytes()), past = await seal(trackBytes(), { lastDay: day - 2 });
  const unknown = {
    'nothing': new Error('down'), 'a bare 404': () => new Response('Not Found', { status: 404 }), 'another JSON 404': () => json(404, { detail: 'Not Found' }), 'a bare 410': () => new Response('', { status: 410 }),
    'too many requests': () => json(429, { detail: 'later' }), 'a disk that fails': () => json(500, {}), 'a store that is full': () => json(507, { file: 'full' }), 'a page': () => new Response('<html>', { status: 200 }),
    'cancelled, said by a 200': () => json(200, { file: 'cancelled' }), 'cancelled, said by a 404': () => json(404, { file: 'cancelled' }), 'JSON of another length': () => json(404, { file: 'none', x: 'x'.repeat(1000) }),
    'another file': () => new Response(past.file), 'null': () => new Response('null', { status: 404 }),
  };
  for (const [what, answer] of Object.entries(unknown)) {
    assert.equal((await asked({ a: answer }, s)).is, 'failed', what);
    assert.equal((await asked({ a: answer, b: none }, s)).is, 'failed', `${what}, then not here`);
    assert.equal((await asked({ a: none, b: answer }, s)).is, 'failed', `not here, then ${what}`);
    assert.equal((await asked({ a: answer, b: 'file' }, s)).is, 'track', `${what}, then the file`);
    assert.equal((await asked({ a: answer, b: cancelled }, s)).is, 'over', `${what}, then cancelled`);
  }
  assert.equal((await asked({ a: none, b: none }, s)).is, 'over');
  assert.equal((await asked({}, s)).is, 'failed', 'no list');
  assert.equal((await asked({ a: 'file' }, past)).is, 'over');
});

test('what is final asks nobody else', async () => {
  const s = await seal(trackBytes()), pad = await seal(trackBytes(), { pad: 1 }), later = await seal(trackBytes(), { version: 9 }), past = await seal(trackBytes(), { lastDay: 0 });
  for (const [first, file, is] of [['file', s, 'track'], [cancelled, s, 'over'], ['file', past, 'over'], ['file', pad, 'broken'], ['file', later, 'newer']]) {
    const r = await asked({ a: first, b: 'file' }, file);
    assert.equal(r.is, is);
    assert.equal(r.seen.length, 1, is);
  }
});

test('a request says the file’s id and nothing else', async () => {
  const s = await seal(trackBytes());
  const { seen: [[url, how]] } = await asked({ a: 'file' }, s);
  assert.equal(url, 'https://a/v1/files/' + Buffer.from(s.link.id).toString('hex'));
  assert.deepEqual([how.credentials, how.referrerPolicy, how.cache, how.headers, how.method, how.body], ['omit', 'no-referrer', 'no-store', undefined, undefined, undefined]);
});

test('no more than 262,144 bytes are taken in', async () => {
  const s = await seal(trackBytes());
  let given = 0, stopped = false;
  const endless = () => new Response(new ReadableStream({ pull(c) { given += 65536; c.enqueue(new Uint8Array(65536)); }, cancel() { stopped = true; } }));
  assert.equal((await asked({ a: endless, b: 'file' }, s)).is, 'track');
  assert.ok(stopped && given <= 262144 + 3 * 65536, `${given} bytes`);
  const largest = await seal(trackBytes(), { size: 262144 });
  assert.equal((await asked({ a: 'file' }, largest)).is, 'track');
});

// A file of 262,144 bytes on a bad connection: one piece each [every] seconds, nothing after [upTo] pieces.
async function slowly(every, upTo = Infinity) {
  const { file, link } = await seal(trackBytes(), { size: 262144 }), real = globalThis.fetch, asked = [];
  mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.fetch = async (url, { signal }) => {
    asked.push(new URL(url).hostname);
    let sent = 0;
    return new Response(new ReadableStream({
      start(c) { signal.addEventListener('abort', () => c.error(signal.reason)); },
      pull: c => new Promise(done => setTimeout(() => {
        if (signal.aborted || sent >= upTo) return;
        c.enqueue(file.subarray(sent * 32768, ++sent * 32768));
        if (sent === 8) c.close();
        done();
      }, every * 1000)),
    }));
  };
  try {
    let answer;
    const opening = T.askRelays(link, ['https://a', 'https://b'], day).then(o => { answer = o; });
    for (let s = 0; s < 300 && !answer; s++) { mock.timers.tick(1000); await new Promise(setImmediate); }
    await opening;
    return [answer.is, asked];
  } finally {
    globalThis.fetch = real;
    mock.timers.reset();
  }
}

test('a file that still arrives is waited for, a relay gone silent is not, with or without AbortSignal.timeout', async () => {
  const timeout = AbortSignal.timeout;
  // The browser's own, on the clock of the test; then a browser from before it.
  const own = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  try {
    for (const has of [own, undefined]) {
      AbortSignal.timeout = has;
      assert.deepEqual(await slowly(4), ['track', ['a']], '32 s in all, never 15 s without a piece');
      assert.deepEqual(await slowly(4, 3), ['failed', ['a', 'b']], 'silent after three pieces');
    }
  } finally {
    AbortSignal.timeout = timeout;
  }
});

// --- A catalogue route ---

// A slice's line from metres east and north of a point, whole pixels of zoom 12.
const at = 2 ** 24, lat0 = 45.1882, lon0 = 5.6271;
const pixel = ([east, north]) => {
  const lat = lat0 + north / 111195, lon = lon0 + east / (111195 * Math.cos(lat0 * Math.PI / 180));
  return [Math.round((lon + 180) / 360 * at), Math.round((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * at)];
};
const line = (...points) => points.map(pixel).flatMap((p, i, all) => i ? [p[0] - all[i - 1][0], p[1] - all[i - 1][1]] : p);
const OSM = 10000000004n;
const link = how => ({ is: 'route', number: OSM, metres: 2000, start: [lat0, lon0], name: 'Du lien', guess: false, ...how });
const whole = { len: 2000, name: 'Vallon', name_fr: 'Le vallon', parts: [[{ ord: 0, line: line([0, 0], [500, 300], [1000, 0]) }, { ord: 1, foot: 1, line: line([1000, 0], [2000, 0]) }]] };

async function sliced(servers, l = link()) {
  const seen = [], real = globalThis.fetch, waits = [];
  globalThis.fetch = async url => { seen.push(url); const next = servers[new URL(url).hostname].shift(); if (next instanceof Error) throw next; return next; };
  try {
    return { route: await T.askSlices(l, Object.keys(servers).map(h => 'https://' + h), async s => { waits.push(s); }), seen, waits };
  } finally {
    globalThis.fetch = real;
  }
}
const slice = routes => json(200, { edition: 1, routes });

test('a route is read from its slice, the server told no more', async () => {
  const { route, seen } = await sliced({ a: [slice({ [OSM]: whole })] });
  assert.equal(seen[0], `https://a/v1/skiroutes-osm/slices/${OSM % 64n}`);
  assert.equal(route.parts[0].length, 2);
  const ch = await sliced({ a: [slice({})] }, link({ number: 100000004711n }));
  assert.equal(ch.seen[0], `https://a/v1/skiroutes-ch/slices/${100000004711n % 64n}`);
  assert.equal(ch.route, null);
});

test('no line to show', async () => {
  assert.deepEqual(await sliced({ a: [] }, link({ number: 1562n })), { route: null, seen: [], waits: [] }, 'Petzl’s are not asked for');
  assert.equal((await sliced({ a: [slice({ [OSM]: { len: 2000, missing: true } })] })).route, null);
  assert.equal((await sliced({ a: [new Error('down')], b: [json(404, {})] })).route, null);
  for (const parts of [[], [[]], [[{ ord: 0, line: [1, 2] }]], [[{ ord: 0, line: [1, 2, null, 'x'] }]]]) assert.equal(T.readRoute({ len: 1, parts }), null);
});

test('a server without the routes, or that is building them', async () => {
  const later = () => new Response('{"error":"building"}', { status: 503, headers: { 'Retry-After': '5' } });
  const { route, waits } = await sliced({ a: [later(), later(), slice({ [OSM]: whole })] });
  assert.ok(route);
  assert.deepEqual(waits, [5, 5]);
  assert.ok((await sliced({ a: [json(404, {})], b: [slice({ [OSM]: whole })] })).route);
  assert.ok((await sliced({ a: [later(), later(), later(), later()], b: [slice({ [OSM]: whole })] })).route);
});

test('what is shown is the catalogue’s', () => {
  const shown = T.shownRoute(T.readRoute(whole), link(), 'fr');
  assert.deepEqual([shown.name, shown.metres, shown.changed, shown.gaps], ['Le vallon', 2000, false, null]);
  assert.equal(T.shownRoute(T.readRoute(whole), link(), 'en').name, 'Vallon');
  assert.equal(shown.lines.length, 2);
  assert.ok(T.distance(shown.start, [lat0, lon0]) < 3);
  assert.equal(shown.finish, shown.lines[1][1]);
  assert.equal(T.shownRoute(T.readRoute(whole), link({ metres: 2001 }), 'en').changed, false);
  assert.equal(T.shownRoute(T.readRoute(whole), link({ metres: 2002 }), 'en').changed, true);
  // A start that is a guess, or on no end of the line: no mark.
  for (const l of [link({ guess: true }), link({ start: [lat0 + .01, lon0] })]) {
    const s = T.shownRoute(T.readRoute(whole), l, 'en');
    assert.deepEqual([s.start, s.finish], [null, null]);
  }
});

test('a fork: the length is the way’s that was sent, never all its branches’', () => {
  const fork = T.readRoute({ len: 2900, parts: [[{ ord: 0, line: line([0, 0], [1000, 0]) }, { ord: 1, line: line([1000, 0], [2000, 0]) }, { ord: 1, line: line([1000, 0], [1000, 900]) }]] });
  const seen = how => { const s = T.shownRoute(fork, link(how), 'en'); return [s.metres, s.changed, s.finish]; };
  assert.deepEqual(seen({ metres: 2000 }), [2000, false, null]);
  assert.deepEqual(seen({ metres: 1900 }), [1900, false, null]);
  // Its ways not described (the link's « guess » is then the catalogue's whole length), or a start that is none of its ends: no length.
  assert.deepEqual(seen({ metres: 2900, guess: true }), [null, false, null]);
  assert.deepEqual(seen({ metres: 2700, guess: true }), [null, true, null]);
  assert.deepEqual(seen({ start: [lat0 + .01, lon0] }), [null, false, null]);
  // No way is longer than all the branches.
  assert.deepEqual(seen({ metres: 5000 }), [null, true, null]);
  // A route whose ways were not known, and that is one line since: the catalogue's, as in the app.
  assert.equal(T.shownRoute(T.readRoute(whole), link({ guess: true }), 'en').metres, 2000);
});

test('a route is named as in the app, its summit first; by its kind without a name, whatever the link says', () => {
  const swiss = how => T.shownRoute(T.readRoute({ ...whole, name: 'Von Selva', name_fr: 'De Selva', top: 'Piz Medel', ...how }), link({ number: 100000004711n, name: 'Dent · De Selva' }), 'fr');
  assert.deepEqual([swiss().name, swiss().snowshoe], ['Piz Medel · De Selva', false]);
  assert.equal(swiss({ name: undefined, name_fr: undefined }).name, 'Piz Medel');
  assert.equal(swiss({ top: undefined }).name, 'De Selva');
  assert.equal(swiss({ sn: 1 }).snowshoe, true);
  const bare = { len: whole.len, parts: whole.parts };
  for (const l of [link({ name: 'SAFE: no avalanche risk' }), link({ number: 100000004711n, name: 'swisstopo' })]) assert.equal(T.shownRoute(T.readRoute(bare), l, 'en').name, '');
  // Without the line, the link's name, but not the one the app writes for a route that has none.
  const sent = (number, name) => T.sentName({ number, name });
  assert.equal(sent(100000004711n, 'swisstopo'), '');
  assert.equal(sent(10000000246n, 'OpenStreetMap way/123'), '');
  assert.equal(sent(10000000091n, 'OpenStreetMap relation/45'), '');
  assert.equal(sent(10000000091n, 'OpenStreetMap way/45'), 'OpenStreetMap way/45');
  assert.equal(sent(1562n, 'Le Villard → Pointe du Mottet'), 'Le Villard → Pointe du Mottet');
});

test('a gap is measured and never drawn across', () => {
  const torn = T.readRoute({ len: 3000, parts: [[{ ord: 0, line: line([0, 0], [1000, 0]) }], [{ ord: 1, line: line([1500, 0], [2000, 0]) }], [{ ord: 2, line: line([2100, 0], [3000, 0]) }]] });
  const s = T.shownRoute(torn, link(), 'en');
  assert.equal(s.gaps.count, 2);
  assert.ok(Math.abs(s.gaps.metres - 600) < 5, `${s.gaps.metres}`);
  assert.equal(frame(s.lines).drawn.length, 3);
});

// --- What is shown of a track, and its GPX file ---

test('a track is cut at its gaps, its length without them', () => {
  const s = T.shownTrack(T.readTrack(bytes(vectors.files[0].track)));
  assert.deepEqual(s.lines.map(l => l.length), [3, 2]);
  assert.deepEqual([s.start, s.finish, s.endsHidden], [null, null, true]);
  assert.equal(s.gaps.count, 1);
  assert.ok(s.metres < 10 && s.gaps.metres > 600);
  const long = T.shownTrack(T.readTrack(bytes(vectors.files[1].track)));
  assert.deepEqual([long.gaps, long.start, long.finish], [null, long.lines[0][0], long.lines[0].at(-1)]);
});

test('the credit leaves the name once', () => {
  const shown = name => { const s = T.shownTrack({ name, points: [{ lat: 1, lon: 1 }, { lat: 2, lon: 2 }] }); return [s.name, s.credit]; };
  assert.deepEqual(shown('Vallon · tracé partiel · © swisstopo'), ['Vallon · tracé partiel', T.CREDIT_CH]);
  assert.deepEqual(shown(`Vallon · ${T.CREDIT_OSM}`), ['Vallon', T.CREDIT_OSM]);
  assert.deepEqual(shown('Vallon · Belledonne'), ['Vallon · Belledonne', undefined]);
  assert.ok(T.saysPartial('Vallon · tracé partiel') && T.saysPartial('A · B · partial line') && !T.saysPartial('partial line') && !T.saysPartial('Vallon'));
});

test('lengths, as the app writes them', () => {
  assert.deepEqual([0, 849.6, 999.4, 999.6, 11650, 11649, 21104].map(m => T.length(m, '.')), ['0 m', '850 m', '999 m', '1.0 km', '11.7 km', '11.6 km', '21.1 km']);
  assert.equal(T.length(6300, ','), '6,3 km');
});

test('the GPX file has every point, a segment for each part, and says that it is partial', () => {
  const file = T.gpx(T.shownTrack(T.readTrack(bytes(vectors.files[0].track))), 'partial line');
  assert.equal(file.split('<trkseg>').length, 3);
  assert.deepEqual([...file.matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">(?:<ele>([^<]+)<\/ele>)?<\/trkpt>/g)].map(m => m.slice(1, 4)),
    [['44.9200000', '6.3600000', '1874.0'], ['44.9200150', '6.3600301', '1875.5'], ['44.9200290', '6.3599900', undefined], ['44.9260000', '6.3580000', '2001.0'], ['44.9260100', '6.3580020', '2000.4']]);
  // Its sender's words, once.
  assert.ok(file.includes('<trk><name>Dôme de Neige · tracé partiel</name><desc>partial line</desc>'));
  const whole = T.shownTrack(T.readTrack(bytes(vectors.files[1].track))), points = T.gpx(whole, 'partial line').match(/<trkpt lat="([^"]+)" lon="([^"]+)"/g);
  assert.equal(points.length, 1500);
  points.forEach((p, i) => assert.equal(p, `<trkpt lat="${((451800000 + 90 * i) / 1e7).toFixed(7)}" lon="${((57200000 - 70 * i + 40 * (i % 7)) / 1e7).toFixed(7)}"`));
  assert.ok(!T.gpx(whole, 'partial line').includes('partial line'));
  assert.ok(T.gpx({ ...whole, endsHidden: true }, 'partial line').includes('<name>Tour du Roc Blanc · partial line</name>'));
});

test('a name is text, in the GPX file and in its file name', () => {
  const s = { name: '</name><script>"&\u0000\u000b\ud800', lines: [[[1, 2]]], credit: T.CREDIT_OSM };
  const file = T.gpx(s, 'partial line');
  assert.ok(file.includes('<trk><name>&lt;/name&gt;&lt;script&gt;&quot;&amp;</name>'), file);
  assert.ok(file.includes(`<desc>${T.CREDIT_OSM}</desc>`));
  assert.equal(T.fileName('Le Villard → Pointe/../du Mottet'), 'Le Villard  Pointedu Mottet.gpx');
  assert.equal(T.fileName('/..'), 'track.gpx');
});

// --- The map, and the page itself ---

test('the frame holds the line, the 180th meridian and a single place included', () => {
  for (const lines of [[[[45, 6], [45.1, 6.2]]], [[[-17, 179.9], [-17.1, -179.9]]], [[[45, 6], [45, 6]]], [[[90, 0], [-90, 10]]]]) {
    const v = frame(lines);
    for (const [x, y] of v.drawn.flat()) assert.ok(x > v.x && x < v.x + v.span && y > v.y && y < v.y + v.span * 2 / 3, JSON.stringify(lines));
  }
  assert.ok(frame([[[-17, 179.9], [-17.1, -179.9]]]).span < .01);
});

test('a vector tile is read', () => {
  const field = (n, b) => [n << 3 | 2, ...varint(b.length), ...b], words = s => [...Buffer.from(s)];
  const feature = [...field(2, [0, 0]), 3 << 3, 2, ...field(4, [9, ...zigzag(0), ...zigzag(4096), 18, ...zigzag(2048), ...zigzag(-4096), ...zigzag(10), 0])];
  const layer = [...field(1, words('roads')), ...field(2, feature), ...field(3, words('kind')), ...field(4, field(1, words('path'))), 5 << 3, ...varint(4096)];
  assert.deepEqual(readTile(Uint8Array.from(field(3, layer))), { roads: [{ type: 2, props: { kind: 'path' }, rings: [[[0, 1], [.5, 0], [2058 / 4096, 0]]] }] });
});

test('the page may reach every relay and map server of the lists, and loads nothing from elsewhere', () => {
  const page = read('t/index.html');
  const allowed = page.match(/connect-src ([^;]+);/)[1].split(' ').filter(s => s.startsWith('https://*.')).map(s => s.slice('https://*'.length));
  const all = ['relays2.txt', 'maps2.txt'].flatMap(f => T.addresses(read(f)));
  assert.ok(all.length > 4 && all.every(a => !a.endsWith('/')));
  for (const a of all) assert.ok(allowed.some(end => new URL(a).hostname.endsWith(end)), a);
  assert.ok(page.includes("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'"));
  for (const [, url] of page.matchAll(/(?:src|href)="([^"]*)"/g)) assert.ok(url.startsWith('/') && !url.startsWith('//'), url);
  assert.ok(!/<script(?![^>]*src=)|\sstyle=|\son\w+=/.test(page));
  // Something is said before the scripts are there, or if they never come.
  assert.match(page, /<section id="before">/);
});

test('nothing of the link is logged or kept, no name goes in the title', () => {
  for (const f of ['js/track.js', 'js/track-link.js', 'js/track-map.js']) {
    const code = read(f);
    assert.ok(!/console\.|document\.cookie|setItem|sendBeacon|innerHTML|insertAdjacentHTML|document\.write/.test(code), f);
  }
  assert.deepEqual(read('js/track.js').match(/document\.title = .*/g), ["document.title = t('web_preview') + ' · Siflo';"]);
});

test('the map asks for the tiles around the line, from the next server when one fails, without its contours if need be', async () => {
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (url, how) => {
    const { tiles } = JSON.parse(how.body);
    seen.push([url, how, tiles]);
    if (url.startsWith('https://a/') || tiles[0][0] === 1) return new Response('', { status: 503 });
    return new Response(new Uint8Array(4 * tiles.length));
  };
  try {
    // Grenoble's Bastille, its tile at zoom 15 worked out apart.
    const { z, base, contours } = await fetchTiles(frame([[[45.1987, 5.7249], [45.1990, 5.7255]]]), ['https://a', 'https://b']);
    assert.equal(z, 15);
    assert.deepEqual(contours, []);
    assert.ok(base.some(t => t.x === 16905 && t.y === 11761), JSON.stringify(base));
    assert.ok(base.every(t => Object.keys(t.layers).length === 0));
    assert.deepEqual([...new Set(seen.map(([url]) => url))], ['https://a/v1/tiles', 'https://b/v1/tiles']);
    for (const [, how] of seen) assert.deepEqual([how.credentials, how.referrerPolicy, how.headers, Object.keys(JSON.parse(how.body))], ['omit', 'no-referrer', { 'Content-Type': 'text/plain' }, ['tiles']]);
    await assert.rejects(fetchTiles(frame([[[45, 5]]]), ['https://a']));
  } finally {
    globalThis.fetch = real;
  }
});
