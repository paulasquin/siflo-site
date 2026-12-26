// /t: the page of a link to a track (mockup docs/mockups/share-links.md of the app repository, S8, S8b, S22). The link's content sits
// after the #, which the browser never sends: it stays in this page and goes in no request, title nor log. The maths and the
// formats are in js/track-link.js, the drawing in js/track-map.js.
import { addresses, ask, askRelays, askSlices, fileName, gpx, length, parseLink, saysPartial, sentName, shownRoute, shownTrack, source } from './track-link.js';
import { draw, fetchTiles, frame, placeOf } from './track-map.js';

// [fr, en], the texts of the mockup's table under its keys.
const TEXTS = {
  web_preview: ['Une trace partagée avec Siflo', 'A track shared with Siflo'],
  track_loading: ['Chargement de la trace…', 'Loading the track…'],
  track_link_from: ['Trace reçue par lien', 'Track received by link'],
  kind_ski_route: ['Itinéraire de ski de rando', 'Ski-touring route'],
  kind_snowshoe_route: ['Itinéraire de raquette', 'Snowshoe route'],
  track_ends_hidden: ['Départ et arrivée masqués', 'Start and finish hidden'],
  track_partial_suffix: ['tracé partiel', 'partial line'],
  track_gap: ['Tracé manquant · %1$s', 'Line missing · %1$s'],
  track_gaps: ['Tracé manquant · %1$s en %2$d endroits', 'Line missing · %1$s in %2$d places'],
  track_link_changed: ['Itinéraire modifié depuis l’envoi', 'Route changed since it was sent'],
  point_route_start: ['Départ', 'Start'],
  web_no_line: ['Tracé non affiché ici', 'Line not shown here'],
  web_show_map: ['Afficher la carte', 'Show the map'],
  web_install: ['Installer Siflo', 'Install Siflo'],
  web_install_hint: ['Gratuite, sans compte. Puis touchez «\u00a0Coller\u00a0» dans Siflo.', 'Free, no account. Then tap “Paste” in Siflo.'],
  web_no_paste: ['Pas de «\u00a0Coller\u00a0»\u00a0? Rouvrez ce lien.', 'No “Paste”? Open this link again.'],
  web_open: ['Ouvrir dans Siflo', 'Open in Siflo'],
  web_scan: ['Scannez avec votre téléphone', 'Scan with your phone'],
  web_gpx: ['Fichier GPX', 'GPX file'],
  avalanche_failed: ['Échec du téléchargement', 'Download failed'],
  retry: ['Réessayer', 'Retry'],
  track_link_expired: ['Lien expiré ou annulé', 'Link expired or cancelled'],
  track_link_expired_sub: ['Demandez-en un nouveau.', 'Ask for a new one.'],
  track_link_broken: ['Lien incomplet', 'Incomplete link'],
  track_link_broken_sub: ['Demandez-le à nouveau.', 'Ask for it again.'],
  trusted_link_newer: ['Ce lien demande une version plus récente de Siflo.', 'This link needs a newer version of Siflo.'],
  ski_route_credit: ['© Fondation PETZL – Skitourenguru · CC BY-ND 4.0', '© Fondation PETZL – Skitourenguru · CC BY-ND 4.0'],
  ski_route_credit_osm: ['© les contributeurs d’OpenStreetMap (ODbL)', '© OpenStreetMap contributors (ODbL)'],
  ski_route_credit_swiss: ['© swisstopo, avec le CAS', '© swisstopo, with the SAC'],
};
const CREDITS = { petzl: 'ski_route_credit', osm: 'ski_route_credit_osm', ch: 'ski_route_credit_swiss' };

let saved = null;
try { saved = localStorage.getItem('lang'); } catch (e) {}
const lang = /^fr\b/i.test(new URLSearchParams(location.search).get('lang') || saved || navigator.language || '') ? 'fr' : 'en';
const decimal = lang === 'fr' ? ',' : '.';
const t = (key, ...args) => args.reduce((s, a, i) => s.replace(new RegExp(`%${i + 1}\\$[sd]`), () => a), TEXTS[key][lang === 'fr' ? 0 : 1]);
const $ = id => document.getElementById(id);

$('before').remove();
document.documentElement.lang = lang;
document.title = t('web_preview') + ' · Siflo';
document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
// GitHub Pages sends /t to /t/: the address is put back as the link was, to be copied or opened again as it is.
if (location.pathname === '/t/') history.replaceState(null, '', '/t' + location.search + location.hash);

// iPadOS says Macintosh, with a touch screen.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const android = /Android/.test(navigator.userAgent);

// A line of text of its own, hidden when there is none.
function say(id, words) {
  $(id).hidden = !words;
  ($(id).querySelector('span') ?? $(id)).textContent = words ?? '';
}

// One of the page's three parts: the wait, a message, the track.
function part(id) {
  for (const p of ['wait', 'said', 'shown']) $(p).hidden = p !== id;
}

function message(title, sub, { retry, sad } = {}) {
  part('said');
  $('said-title').textContent = t(title);
  say('said-sub', sub && t(sub));
  $('said').querySelectorAll('svg').forEach(s => { s.toggleAttribute('hidden', s.classList.contains('link') === !!sad); });
  $('retry').hidden = !retry;
}

// Of a later version: Siflo, once up to date, may read what this page does not.
function newer(address) {
  message('trusted_link_newer', null, { sad: true });
  if (/#[\w-]+$/.test(address)) toSiflo(address);
}

// The way to Siflo under what is shown: on a phone its store, and the app itself; elsewhere the QR code, for a phone to scan, once it
// is drawn: a link longer than a code holds has none.
let toScan = null;
async function toSiflo(link) {
  const phone = ios || android;
  toScan = link;
  $('install').hidden = !link || !phone;
  $('scan').hidden = true;
  if (!link) return;
  if (phone) {
    const path = link.slice('https://siflo.app'.length);
    $('open').href = android ? `intent://siflo.app${path}#Intent;scheme=https;package=app.siflo;end` : 'https://open.siflo.app' + path;
    $('store').onclick = () => {
      const open = () => { location.href = android ? 'https://play.google.com/store/apps/details?id=app.siflo' : 'https://apps.apple.com/app/id6827630745'; };
      Promise.resolve().then(() => navigator.clipboard.writeText(link)).then(open, open);
    };
    return;
  }
  let code;
  try {
    const { qrcode } = await import('../assets/vendor/qrcode-generator/qrcode.mjs');
    code = qrcode(0, 'M');
    code.addData(link, 'Byte');
    code.make();
  } catch (e) {
    return;
  }
  if (toScan !== link) return;
  const canvas = $('qr'), n = code.getModuleCount(), c = canvas.getContext('2d');
  canvas.width = canvas.height = (n + 8) * 8;
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.width);
  c.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) c.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
  $('scan').hidden = false;
}

// What is drawn now; its tiles once the map was asked for.
let drawing = null;
const redraw = () => { if (drawing) draw($('line'), drawing.view, drawing); };
new ResizeObserver(redraw).observe($('line'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);

const list = async file => addresses(new TextDecoder().decode((await ask(file, () => 1 << 16, { cache: 'no-cache' })).bytes));

// [shown]: js/track-link.js, shownTrack or shownRoute; a route's [link] alone when its line is not here.
function show(shown, link, kind, credit, address) {
  part('shown');
  // Without the line, a guess is the length of all its branches.
  const metres = shown ? shown.metres : link.guess ? null : link.metres;
  // Written by whoever made the link: as text only, without what would turn the words around it.
  const name = (shown ? shown.name : sentName(link)).replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '').trim();
  $('name').textContent = name || (kind ?? t('web_preview'));
  say('kind', [name && kind, metres && length(metres, decimal)].filter(Boolean).join(' · '));
  say('changed', shown?.changed && t('track_link_changed'));
  say('hidden', shown?.endsHidden && t('track_ends_hidden') + (saysPartial(name) ? '' : ' · ' + t('track_partial_suffix')));
  const { gaps } = shown ?? {};
  say('gaps', gaps && (gaps.count > 1 ? t('track_gaps', length(gaps.metres, decimal), gaps.count) : t('track_gap', length(gaps.metres, decimal))));
  const coordinates = !shown && !link.guess && link.start.map(v => v.toFixed(4).replace('.', decimal)).join(' ');
  say('start', coordinates && `${t('point_route_start')} · ${coordinates}`);
  $('no-line').hidden = !!shown;
  $('drawing').hidden = $('gpx').hidden = !shown;
  $('credit').hidden = !credit;
  $('credit').textContent = credit ?? '';
  toSiflo(address);
  if (!shown) return;

  const view = frame(shown.lines);
  const now = drawing = { view, start: shown.start && placeOf(view, shown.lines, shown.start), finish: shown.finish, lang };
  $('line').setAttribute('aria-label', $('name').textContent);
  redraw();
  // The tiles come gzipped: a browser that cannot open them (Safari before 16.4) is not offered the map.
  $('map').hidden = !('DecompressionStream' in window);
  $('map').querySelector('span').textContent = t('web_show_map');
  $('map').disabled = false;
  $('map-credit').hidden = true;
  // The area goes to the map server on this tap only.
  $('map').onclick = async () => {
    $('map').disabled = true;
    try {
      now.tiles = await fetchTiles(view, await list('/maps2.txt'));
      if (drawing !== now) return;
      $('map').hidden = true;
      $('map-credit').hidden = false;
      redraw();
    } catch (e) {
      if (drawing !== now) return;
      $('map').disabled = false;
      $('map').querySelector('span').textContent = `${t('avalanche_failed')} · ${t('retry')}`;
    }
  };
  $('gpx').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([gpx({ ...shown, name: $('name').textContent }, t('track_partial_suffix'))], { type: 'application/gpx+xml' }));
    a.download = fileName(name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
}

let opening = 0;
async function open() {
  const mine = ++opening;
  drawing = null;
  part('wait');
  toSiflo(null);
  $('gpx').hidden = $('credit').hidden = true;
  const fragment = location.hash.slice(1);
  const link = parseLink(fragment);
  const address = 'https://siflo.app/t#' + fragment;
  if (link.is === 'broken') return message('track_link_broken', 'track_link_broken_sub', { sad: true });
  if (link.is === 'newer') return newer(address);
  if (link.is === 'route') {
    const { id } = source(link.number);
    const route = await askSlices(link, id === 'petzl' ? [] : await list('/maps2.txt').catch(() => []));
    if (mine !== opening) return;
    const shown = route && shownRoute(route, link, lang);
    // Without its slice, nothing says whether a swisstopo route is for snowshoes: it is not said to be for skis.
    return show(shown, link, id === 'ch' && !shown ? null : t(shown?.snowshoe ? 'kind_snowshoe_route' : 'kind_ski_route'), t(CREDITS[id]), address);
  }
  const opened = await askRelays(link, await list('/relays2.txt').catch(() => []));
  if (mine !== opening) return;
  if (opened.is === 'track') {
    const shown = shownTrack(opened.track);
    return show(shown, {}, t('track_link_from'), shown.credit, address);
  }
  if (opened.is === 'over') return message('track_link_expired', 'track_link_expired_sub');
  if (opened.is === 'failed') return message('avalanche_failed', null, { sad: true, retry: true });
  if (opened.is === 'newer') return newer(address);
  message('track_link_broken', 'track_link_broken_sub', { sad: true });
}
$('retry').onclick = open;
addEventListener('hashchange', open);
open();
