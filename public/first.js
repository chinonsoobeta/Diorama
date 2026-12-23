// Runs before anything is drawn: picks the language, sends old links on to the map, and fetches the front page's first picture.
(function () {
  var page = document.documentElement, asked = new URLSearchParams(location.search), lang = asked.get('lang');
  if (lang === 'en' || lang === 'fr') try {
    localStorage.setItem('diorama-language', lang); asked.delete('lang'); // remembered, so the address no longer needs to say it
    history.replaceState(history.state, '', location.pathname + (String(asked) && '?' + asked) + location.hash);
  } catch (e) { /* a private window */ } else try { lang = localStorage.getItem('diorama-language'); } catch (e) { lang = null; }
  if (lang !== 'en' && lang !== 'fr') lang = /^fr/i.test(navigator.language || '') ? 'fr' : 'en';
  page.lang = lang + '-CA';
  if (lang === 'fr') page.classList.add('wait'); // the English is in the page; hide it until it is translated
  if (/\/map(\.html)?$/.test(location.pathname)) return;
  if (asked.has('city')) { location.replace('map.html' + location.search); return; }
  var city, link = document.createElement('link');
  try { city = localStorage.getItem('diorama-city'); } catch (e) { /* a private window */ }
  link.rel = 'preload'; link.as = 'image'; link.href = 'img/h-' + (/^[a-z]+$/.test(city || '') ? city : 'vancouver') + '.webp'; document.head.append(link);
})();
