// /expeditions: the mountain-film series. One entry per episode, newest last; texts are [fr, en] HTML.
// Videos stay on YouTube: the card shows the self-hosted poster, and nothing from YouTube loads before the visitor clicks.
const EPISODES = [
  {
    n: '01', yt: 'TAhiUHu_9Xw', poster: 'mont-blanc.jpg',
    date: ['8 août 1786', '8 August 1786'],
    title: ['Mont Blanc', 'Mont Blanc'],
    sub: ['La première ascension', 'The first ascent'],
    text: ['Personne n’était jamais monté là-haut. Partis de Chamonix sans corde ni crampons, Michel-Gabriel Paccard et Jacques Balmat atteignent le sommet le 8 août 1786 à 18&nbsp;h&nbsp;23, suivis à la longue-vue depuis la vallée.',
      'Nobody had ever been up there. Leaving Chamonix without rope or crampons, Michel-Gabriel Paccard and Jacques Balmat reach the summit on 8 August 1786 at 6:23 pm, watched through a telescope from the valley.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO). Tracé indicatif&nbsp;: itinéraire de 1786 par la montagne de la Côte et les Grands Mulets, d’après Wikipédia («&nbsp;Michel-Gabriel Paccard&nbsp;»). Musique&nbsp;: Grieg, «&nbsp;Au matin&nbsp;» (<i>Peer Gynt</i>), Musopen Symphony, domaine public.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO). Indicative route: the 1786 route by the Montagne de la Côte and the Grands Mulets, after Wikipedia (“Michel-Gabriel Paccard”). Music: Grieg, “Morning Mood” (<i>Peer Gynt</i>), Musopen Symphony, public domain.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/Df7CO6DhgYw/',
      X: 'https://x.com/sifloapp/status/2123076193109029349',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n2lv6z3pak2g',
      Threads: 'https://www.threads.com/@siflo.app/post/Df44MFujFCb',
    },
  },
  {
    n: '02', yt: 'kI0ZGB8_91E', poster: 'cervin.jpg',
    date: ['14 juillet 1865', '14 July 1865'],
    title: ['Le Cervin', 'The Matterhorn'],
    sub: ['La première, par l’arête du Hörnli', 'The first ascent, by the Hörnli ridge'],
    text: ['Sept hommes, une arête, un sommet encore vierge. Partis de Zermatt le 13 juillet 1865, Edward Whymper, le guide chamoniard Michel Croz et cinq compagnons remontent l’arête du Hörnli. Le 14 à 13&nbsp;h&nbsp;40, Whymper et Croz atteignent les premiers le sommet. Michel Croz, Charles Hudson, Douglas Hadow et Francis Douglas ne redescendront pas&nbsp;; des milliers de cordées ont suivi leur trace.',
      'Seven men, one ridge, a summit no one had reached. Leaving Zermatt on 13 July 1865, Edward Whymper, the Chamonix guide Michel Croz and five companions climb the Hörnli ridge. On the 14th at 1:40 pm, Whymper and Croz are the first on the summit. Michel Croz, Charles Hudson, Douglas Hadow and Francis Douglas will not come back down; thousands of rope teams have followed in their steps.'],
    credits: ['Relief et image&nbsp;: swisstopo (swissALTI3D, SWISSIMAGE). Tracé&nbsp;: l’arête du Hörnli, suivie sur le relief. Gravure&nbsp;: Edward Whymper, «&nbsp;Scrambles Amongst the Alps&nbsp;», 1871, domaine public. Musique&nbsp;: Mahler, Symphonie n°&nbsp;5, «&nbsp;Adagietto&nbsp;», Peabody, CC0.',
      'Terrain and imagery: swisstopo (swissALTI3D, SWISSIMAGE). Route: the Hörnli ridge, followed on the terrain. Engraving: Edward Whymper, <i>Scrambles Amongst the Alps</i>, 1871, public domain. Music: Mahler, Symphony No. 5, “Adagietto”, Peabody, CC0.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DgAKDw2Mtnn/',
      TikTok: 'https://www.tiktok.com/@siflo.app/video/7710591037206678816',
      X: 'https://x.com/sifloapp/status/2124109828939203001',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n2t2h33j3k2f',
      Threads: 'https://www.threads.com/@siflo.app/post/DgAL2IijEh3',
    },
  },
  {
    n: '03', yt: 'O7rdNWv_w-8', poster: 'jorasses.jpg',
    date: ['4-6 août 1938', '4-6 August 1938'],
    title: ['Les Grandes Jorasses', 'The Grandes Jorasses'],
    sub: ['La première de l’éperon Walker', 'The first ascent of the Walker Spur'],
    text: ['Deux nuits dans 1&nbsp;200&nbsp;m de paroi. Le 4 août 1938, Riccardo Cassin, Gino Esposito et Ugo Tizzoni attaquent l’éperon Walker, l’un des derniers grands problèmes des Alpes. Trois jours d’escalade et deux bivouacs plus tard, ils sortent dans la tempête au sommet de la pointe Walker (4&nbsp;208&nbsp;m), le 6 août vers 15&nbsp;h. Leur voie est devenue l’une des grandes classiques des Alpes.',
      'Two nights on a 1,200&nbsp;m wall. On 4 August 1938, Riccardo Cassin, Gino Esposito and Ugo Tizzoni set off up the Walker Spur, one of the last great problems of the Alps. After three days of climbing and two bivouacs, they top out in a storm on the Pointe Walker (4,208&nbsp;m) around 3 pm on 6 August. Their route has become one of the great classics of the Alps.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 côté italien. Tracé&nbsp;: l’éperon Walker, calé sur «&nbsp;Grandes Jorasses - Tracé des voies&nbsp;» (Michmuch38, L. Besson, Wikimedia Commons, CC BY-SA 3.0). Musique&nbsp;: Brahms, Symphonie n°&nbsp;3, «&nbsp;Poco allegretto&nbsp;», Musopen, domaine public.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 on the Italian side. Route: the Walker Spur, fitted to “Grandes Jorasses - Tracé des voies” (Michmuch38, L. Besson, Wikimedia Commons, CC BY-SA 3.0). Music: Brahms, Symphony No. 3, “Poco allegretto”, Musopen, public domain.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DgDX8iMsfgR/',
      TikTok: 'https://www.tiktok.com/@siflo.app/video/7711055293987179808',
      X: 'https://x.com/sifloapp/status/2124570900100227451',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n2war6yfsc2j',
      Threads: 'https://www.threads.com/@siflo.app/post/DgDdO2gDABh',
    },
  },
  {
    n: '04', yt: 'mADAASTI__I', poster: 'meije.jpg',
    date: ['16 août 1877', '16 August 1877'],
    title: ['La Meije', 'La Meije'],
    sub: ['Le dernier grand sommet des Alpes', 'The last great summit of the Alps'],
    text: ['Tous les grands sommets des Alpes sont gravis. Sauf un. Depuis des années, les meilleures cordées tentent la Meije sans atteindre le Grand Pic. Emmanuel Boileau de Castelnau, 20&nbsp;ans, s’y engage avec deux guides de Saint-Christophe-en-Oisans, Pierre Gaspard et son fils. Le 4 août, au-dessus du Promontoire, une dalle lisse les arrête&nbsp;: les clous des chaussures glissent, Gaspard la passe pieds nus. Le 16 août 1877, ils atteignent le Grand Pic (3&nbsp;983&nbsp;m). Sceptique, Coolidge refera leur voie un an plus tard et reconnaîtra leur réussite. Leur itinéraire est devenu la voie normale.',
      'Every great summit in the Alps has been climbed. All but one. For years the best climbers have tried the Meije without reaching the Grand Pic. Emmanuel Boileau de Castelnau, aged 20, sets off with two guides from Saint-Christophe-en-Oisans, Pierre Gaspard and his son. On 4 August, above the Promontoire, a smooth slab stops them: their nailed boots slip, so Gaspard climbs it barefoot. On 16 August 1877 they reach the Grand Pic (3,983&nbsp;m). Doubtful, Coolidge will repeat their route a year later and acknowledge their success. Their line has become the normal route.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO). Tracé&nbsp;: voie normale du Grand Pic, calée sur «&nbsp;Meije - South face - Routes&nbsp;» (Krist@f, Camptocamp, Wikimedia Commons, CC BY-SA 2.0 fr). Musique&nbsp;: Brahms, Danse hongroise n°&nbsp;1, US Air Force Band, domaine public.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO). Route: the normal route on the Grand Pic, fitted to “Meije - South face - Routes” (Krist@f, Camptocamp, Wikimedia Commons, CC BY-SA 2.0 fr). Music: Brahms, Hungarian Dance No. 1, US Air Force Band, public domain.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DgIj1dLIX_v/',
      TikTok: 'https://www.tiktok.com/@siflo.app/video/7711801917642460455',
      X: 'https://x.com/sifloapp/status/2125289977672323092',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n33acyr24k2p',
      Threads: 'https://www.threads.com/@siflo.app/post/DgIjo_3jPAl',
    },
  },
  {
    n: '05', yt: 'mZH0lG7qQ1w', poster: 'angeville.jpg',
    date: ['4 septembre 1838', '4 September 1838'],
    title: ['Henriette d’Angeville', 'Henriette d’Angeville'],
    sub: ['La fiancée du mont Blanc', 'The bride of Mont Blanc'],
    text: ['En 1838, le pantalon était interdit aux femmes. Avant elle, une seule femme avait atteint le sommet du mont Blanc, Marie Paradis, en 1808. Henriette d’Angeville, 44&nbsp;ans, conçoit son propre pantalon d’alpinisme et part de Chamonix le 3&nbsp;septembre avec six guides, six porteurs, 24&nbsp;poulets et 18&nbsp;bouteilles de vin. Près du sommet, le mal des montagnes la terrasse, mais elle refuse de renoncer. Le 4&nbsp;septembre 1838, elle atteint le sommet (4&nbsp;807&nbsp;m) et confie la nouvelle à un pigeon, qu’on ne reverra jamais. Chamonix célèbre son retour à coups de canon, et elle devient «&nbsp;la fiancée du mont Blanc&nbsp;».',
      'In 1838, trousers were forbidden to women. Before her, only one woman had reached the summit of Mont Blanc, Marie Paradis, in 1808. Henriette d’Angeville, 44, designs her own climbing trousers and leaves Chamonix on 3 September with six guides, six porters, 24 chickens and 18 bottles of wine. Near the top, altitude sickness floors her, but she refuses to give up. On 4 September 1838 she reaches the summit (4,807&nbsp;m) and entrusts the news to a pigeon, never seen again. Chamonix fires its cannon for her return, and she becomes “the bride of Mont Blanc”.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO). Tracé indicatif&nbsp;: itinéraire de 1838 par les Grands Mulets et le Grand Plateau. Musique&nbsp;: Mendelssohn, Symphonie n°&nbsp;4 «&nbsp;Italienne&nbsp;» (1833), Allegro vivace, Musopen Symphony, domaine public.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO). Indicative route: the 1838 route via the Grands Mulets and the Grand Plateau. Music: Mendelssohn, Symphony No.&nbsp;4 “Italian” (1833), Allegro vivace, Musopen Symphony, public domain.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DgNl6lLRNWt/',
      TikTok: 'https://www.tiktok.com/@siflo.app/video/7712551920354725159',
      X: 'https://x.com/sifloapp/status/2126009446467776828',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n3aa35m5mc2c',
      Threads: 'https://www.threads.com/@siflo.app/post/DgNq922DOg0',
    },
  },
  {
    n: '07', yt: '1R22etBoEoE', poster: 'dubouloz.jpg',
    date: ['13-18 janvier 2022', '13-18 January 2022'],
    title: ['Charles Dubouloz', 'Charles Dubouloz'],
    sub: ['Seul en hiver, face nord des Grandes Jorasses', 'Alone in winter on the north face of the Grandes Jorasses'],
    text: ['Cinq nuits seul dans un hamac, suspendu dans la face nord des Grandes Jorasses. Le 13 janvier 2022, Charles Dubouloz s’engage seul dans Rolling Stones, ouverte en 1979 par quatre grimpeurs tchèques à gauche de l’éperon Walker, avec 35&nbsp;kg de matériel. Il grimpe chaque longueur, redescend, puis hisse ses sacs&nbsp;; la nuit, il dort dans son hamac par −30&nbsp;°C ressentis. Le 18 janvier à 16&nbsp;h&nbsp;44, il sort au soleil au sommet de la pointe Walker (4&nbsp;208&nbsp;m)&nbsp;: personne n’avait encore gravi cette voie seul en hiver. Il le raconte dans le film «&nbsp;De l’ombre à la lumière&nbsp;», de Sébastien Montaz-Rosset, sur Uptrack.',
      'Five nights alone in a hammock, hanging on the north face of the Grandes Jorasses. On 13 January 2022, Charles Dubouloz sets off alone up Rolling Stones, opened in 1979 by four Czech climbers left of the Walker Spur, with 35&nbsp;kg of gear. He climbs each pitch, goes back down, then hauls his bags; at night he sleeps in his hammock at −30&nbsp;°C felt. On 18 January at 4:44 pm he steps into the sun on top of Pointe Walker (4,208&nbsp;m): nobody had climbed the route solo in winter before. He tells the story in the film “De l’ombre à la lumière” by Sébastien Montaz-Rosset, on Uptrack.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 côté italien. Tracé&nbsp;: Rolling Stones, calé sur «&nbsp;Grandes Jorasses - Tracé des voies&nbsp;» (Michmuch38, L. Besson, Wikimedia Commons, CC BY-SA 3.0). Musique&nbsp;: «&nbsp;Five Armies&nbsp;», Kevin MacLeod (incompetech.com), CC BY 4.0.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 on the Italian side. Route: Rolling Stones, fitted to “Grandes Jorasses - Tracé des voies” (Michmuch38, L. Besson, Wikimedia Commons, CC BY-SA 3.0). Music: “Five Armies”, Kevin MacLeod (incompetech.com), CC BY 4.0.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DgfhqrHot7y/',
      X: 'https://x.com/sifloapp/status/2128525242150649900',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n3roowdxis2u',
      Threads: 'https://www.threads.com/@siflo.app/post/DgfioNmjCJt',
    },
  },
  {
    n: '08', yt: 'eG4XBJamsuA', poster: 'geant-ame.jpg',
    date: ['11 avril 2025', '11 April 2025'],
    title: ['Géant dans l’âme', 'Géant dans l’âme'],
    sub: ['Une voie ouverte en un jour sur la Dent du Géant', 'A route opened in one day on the Dent du Géant'],
    text: ['Une seule journée pour ouvrir une voie. Le 11 avril 2025, le fœhn est annoncé pour le lendemain&nbsp;: Kilian Moni, Arthur Poindefert et Mathis Garayt attaquent la face nord de la Dent du Géant à 11&nbsp;h&nbsp;30, en crampons et piolets en bas, en chaussons et mains nues en haut. Dans la longueur clé, le piolet de Kilian ripe&nbsp;: il chute et se tord la cheville. Arthur passe en tête, et Kilian continue de grimper avec Mathis. Vers 20&nbsp;h, tous les trois arrivent au pied de la Vierge du sommet&nbsp;: Géant dans l’âme (500&nbsp;m, M8+) est ouverte. Les Piolets d’Or l’ont citée parmi les ascensions marquantes de 2025. Leur aventure est racontée dans le film «&nbsp;Un jour pour ouvrir&nbsp;», sur Uptrack.',
      'One single day to open a new route. On 11 April 2025, with the föhn due the next day, Kilian Moni, Arthur Poindefert and Mathis Garayt start up the north face of the Dent du Géant at 11:30 am, in crampons with ice axes low down, in rock shoes and bare hands higher up. On the crux, Kilian’s axe slips: he falls and twists his ankle. Arthur takes the lead, and Kilian keeps climbing with Mathis. Around 8 pm all three reach the Madonna on the summit: Géant dans l’âme (500&nbsp;m, M8+) is open. The Piolets d’Or listed it among the notable ascents of 2025. Their adventure is told in the film “Un jour pour ouvrir”, on Uptrack.'],
    credits: ['Relief et image&nbsp;: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 côté italien. Tracé&nbsp;: Géant dans l’âme, calé sur le topo du film «&nbsp;Un jour pour ouvrir&nbsp;» (Uptrack). Photographes de l’ascension&nbsp;: Mathieu Garcia et Florent Irion. Musique&nbsp;: «&nbsp;Sentinel&nbsp;», Scott Buckley (scottbuckley.com.au), CC BY 4.0.',
      'Terrain and imagery: IGN (LiDAR HD, BD ORTHO), Copernicus Sentinel-2 on the Italian side. Route: Géant dans l’âme, after the topo of the film “Un jour pour ouvrir” (Uptrack). Photographers of the climb: Mathieu Garcia and Florent Irion. Music: “Sentinel” by Scott Buckley (scottbuckley.com.au), CC BY 4.0.'],
    also: {
      Instagram: 'https://www.instagram.com/siflo.app/reel/DhDwvT8BKXU/',
      TikTok: 'https://www.tiktok.com/@siflo.app/video/7720341630997302567',
      X: 'https://x.com/sifloapp/status/2133626615040999567',
      Bluesky: 'https://bsky.app/profile/siflo.app/post/3n4v3leyvik2w',
      Threads: 'https://www.threads.com/@siflo.app/post/DhDzW7gDMkS',
    },
  },
];

const UI = {
  fr: { no: 'N°&nbsp;', play: t => `Lire «&nbsp;${t}&nbsp;» sur YouTube`, from: 'La vidéo se lit depuis YouTube, seulement après votre clic.', also: 'Aussi sur' },
  en: { no: 'No.&nbsp;', play: t => `Play “${t}” on YouTube`, from: 'The video plays from YouTube, only once you click.', also: 'Also on' },
};

document.querySelectorAll('section[lang]').forEach(section => {
  const lang = section.lang, i = lang === 'fr' ? 0 : 1, ui = UI[lang];
  section.querySelector('.episodes').innerHTML = EPISODES.slice().reverse().map(e => `
    <article class="episode">
      <div class="media">
        <div class="player">
          <a class="poster" href="https://www.youtube.com/shorts/${e.yt}" data-yt="${e.yt}" data-title="${e.title[i]} · ${e.sub[i]}" aria-label="${ui.play(e.title[i])}">
            <img src="${e.poster}" alt="" width="540" height="960" loading="lazy">
            <span class="play" aria-hidden="true"></span>
          </a>
        </div>
        <p class="from">${ui.from}</p>
      </div>
      <div class="text">
        <p class="eyebrow">${ui.no}${e.n} · ${e.date[i]}</p>
        <h2>${e.title[i]}</h2>
        <p class="sub">${e.sub[i]}</p>
        <p>${e.text[i]}</p>
        <p class="also">${ui.also} ${Object.entries(e.also).map(([name, url]) => `<a href="${url}">${name}</a>`).join(' · ')}</p>
        <p class="credits">${e.credits[i]}</p>
      </div>
    </article>`).join('');
});

document.addEventListener('click', ev => {
  const a = ev.target.closest('a[data-yt]');
  if (!a || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  ev.preventDefault();
  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${a.dataset.yt}?autoplay=1&playsinline=1&rel=0`;
  frame.title = a.dataset.title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  a.replaceWith(frame);
  frame.focus();
});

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
