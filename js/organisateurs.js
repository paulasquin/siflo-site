// /organisateurs and /reporters: pages for festival organisers and for journalists, French and English in place.
// Same language pick as the other pages: ?lang=, then the saved choice, then the browser.
let saved = null;
try { saved = localStorage.getItem('lang'); } catch (e) {}
function setLang(lang) {
  document.documentElement.lang = lang;
  document.querySelectorAll('section[lang]').forEach(e => { e.hidden = e.lang !== lang; });
  document.querySelectorAll('.lang-switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  document.title = document.querySelector(`section[lang="${lang}"]`).dataset.title;
}
setLang(/^fr\b/i.test(new URLSearchParams(location.search).get('lang') || saved || navigator.language || '') ? 'fr' : 'en');
document.querySelectorAll('.lang-switch button').forEach(b => b.addEventListener('click', () => {
  try { localStorage.setItem('lang', b.dataset.lang); } catch (e) {}
  const url = new URL(location.href);
  url.searchParams.set('lang', b.dataset.lang);
  history.replaceState(null, '', url);
  setLang(b.dataset.lang);
}));

// /reporters: the film's poster until a click, then the YouTube player in its place (nothing from YouTube before), as on /labs.
document.querySelectorAll('.hero.film').forEach(box => box.querySelector('.film-play').addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&playsinline=1&rel=0`;
  f.title = box.querySelector('img').alt;
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  box.replaceChildren(f);
  box.classList.add('playing');
}, { once: true }));
