(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var D, cle, moi, onglet = 'billets', sens = 'aller', tic, urls = [];
var NOMS = { jules: 'Jules', sofian: 'Sofian' };

function el(tag, a, kids) {
  var n = document.createElement(tag);
  for (var k in a || {}) {
    var v = a[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  [].concat(kids || []).forEach(function (c) { if (c || c === 0) n.appendChild(typeof c === 'object' ? c : document.createTextNode(c)); });
  return n;
}
function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrire(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
var sobre = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- chiffrement ---------- */
function b64(s) { var b = atob(s), o = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }
function ouvre(k, o) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.slice(0, 12) }, k, o.slice(12)); }
function aes(raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); }
function prends(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.arrayBuffer(); }); }
function deverrouiller(u, code) {
  return fetch('data/m7.json').then(function (r) { return r.json(); }).then(function (m) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey'])
      .then(function (b) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(m.users[u].sel), iterations: m.iter, hash: 'SHA-256' }, b, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); })
      .then(function (k) { return ouvre(k, b64(m.users[u].cle)); });
  }).then(aes).then(function (k) { cle = k; return prends('data/s7.enc'); })
    .then(function (buf) { return ouvre(cle, new Uint8Array(buf)); })
    .then(function (c) { D = JSON.parse(new TextDecoder().decode(c)); moi = u; ecrire('carnet7-pp-sofian', null); ecrire('carnet7-pp-jules', null); ecrire('carnet7', null); retenir(u, code); ecrire('carnet-mdp', null); entrer(); });
}

/* Le code reste en mémoire dans cet onglet seulement, et s'efface après 5 minutes hors de la page. */
var DELAI = 5 * 60 * 1000, session = null, minuterie;
function garder(v) { try { if (v === null) sessionStorage.removeItem('carnet-session'); else sessionStorage.setItem('carnet-session', JSON.stringify(v)); } catch (e) {} }
function retenir(u, code) { session = [u, code, Date.now()]; garder(session); }
function reprendre() { try { var s = JSON.parse(sessionStorage.getItem('carnet-session')); if (s && Date.now() - s[2] < DELAI) return s; } catch (e) {} garder(null); return null; }
function parti() { if (!session) return; session[2] = Date.now(); garder(session); clearTimeout(minuterie); minuterie = setTimeout(verrouiller, DELAI); }
function revenu() { if (!session) return; clearTimeout(minuterie); if (Date.now() - session[2] >= DELAI) verrouiller(); }
document.addEventListener('visibilitychange', function () { if (document.hidden) parti(); else revenu(); });
window.addEventListener('pagehide', parti);
window.addEventListener('pageshow', function (e) { if (e.persisted) revenu(); });

function avatar(n, u) {
  n.style.backgroundImage = 'url("pp/' + u + '.webp")';
  n.textContent = '';
  return n;
}
[].forEach.call(document.querySelectorAll('.profil[data-u]'), function (b) { avatar(b.querySelector('.av'), b.dataset.u); });

/* ---------- porte ---------- */
var choisi, code = '', occupe = false;
function points() { [].forEach.call($('#points').children, function (p, i) { p.className = i < code.length ? 'plein' : ''; }); }
function choisir(u) {
  choisi = u; code = ''; points();
  $('#qui').hidden = true; $('#code').hidden = false;
  $('#code-nom').textContent = NOMS[u]; $('#code-av').className = 'av av-' + u[0]; avatar($('#code-av'), u);
  $('#code-msg').textContent = 'Entre ton code';
}
function taper(n) {
  if (occupe || code.length >= 4) return;
  code += n; points();
  if (code.length < 4) return;
  occupe = true; $('#code-msg').textContent = 'Ouverture…';
  deverrouiller(choisi, code).then(function () { occupe = false; code = ''; points(); }, function (e) {
    var z = $('#points'); z.classList.remove('non'); void z.offsetWidth; z.classList.add('non');
    $('#code-msg').textContent = e && e.name === 'OperationError' ? 'Code incorrect' : 'Ouvre une première fois avec du réseau';
    setTimeout(function () { code = ''; occupe = false; points(); }, 500);
  });
}
[].forEach.call(document.querySelectorAll('.profil[data-u]'), function (b) { b.onclick = function () { choisir(b.dataset.u); }; });
$('#retour').onclick = function () { $('#code').hidden = true; $('#qui').hidden = false; code = ''; };
['1','2','3','4','5','6','7','8','9','','0','⌫'].forEach(function (n) {
  $('#clavier').appendChild(n === '' ? el('span') : el('button', { type: 'button', text: n, class: n === '⌫' ? 'eff' : null, 'aria-label': n === '⌫' ? 'Effacer' : n, onclick: function () { if (n === '⌫') { if (!occupe) { code = code.slice(0, -1); points(); } } else taper(n); } }));
});
document.addEventListener('keydown', function (e) { if ($('#code').hidden || $('#porte').hidden) return; if (/^\d$/.test(e.key)) taper(e.key); if (e.key === 'Backspace') { code = code.slice(0, -1); points(); } });

/* ---------- application ---------- */
var ICONES = {
  billets: '<path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.500a2.500 2.500 0 0 0 0-5z"/><path d="M14 6v2m0 3v2m0 3v2"/>',
  infos: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};
var ONGLETS = [['billets', 'Billets'], ['infos', 'Infos']];
function entrer() {
  $('#porte').hidden = true; $('#appli').hidden = false;
  var b = $('#barre'); b.textContent = '';
  ONGLETS.forEach(function (o) {
    var x = el('button', { type: 'button', 'data-o': o[0], onclick: function () { aller(o[0]); } });
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[o[0]] + '</svg><span>' + o[1] + '</span>';
    b.appendChild(x);
  });
  sens = new Date() > new Date(D.itineraire.etapes.filter(function (e) { return e.id === 's5'; })[0].quand) ? 'retour' : 'aller';
  aller('billets', true);
}
function remplir(v, nom) {
  v.textContent = '';
  ({ billets: vueBillets, infos: vueInfos })[nom](v);
}
function dessiner() { var v = $('#vue'); v.classList.remove('glisse'); remplir(v, onglet); }
function rang(o) { for (var i = 0; i < ONGLETS.length; i++) if (ONGLETS[i][0] === o) return i; return 0; }
function barre(pos, anime) {
  var b = $('#barre'), p = b.querySelector('.pilule');
  if (!p) { p = el('span', { class: 'pilule' }); b.insertBefore(p, b.firstChild); }
  p.style.transition = anime ? '' : 'none';
  p.style.transform = 'translateX(' + pos * 100 + '%)';
  [].forEach.call(b.querySelectorAll('button'), function (x, i) { x.setAttribute('aria-current', i === Math.round(pos) ? 'page' : 'false'); });
}
var fantome = null, enCours = false, DUREE = 'transform .38s cubic-bezier(.22,.9,.24,1)';
function preparer(o, cote) {
  fantome = el('main', { class: 'fantome glisse' });
  fantome.dataset.o = o; fantome.dataset.cote = cote;
  $('#appli').appendChild(fantome);
  remplir(fantome, o);
  placer(0, false);
}
function placer(dx, anime) {
  var v = $('#vue'), w = window.innerWidth;
  v.style.transition = anime ? DUREE : 'none';
  v.style.transform = dx ? 'translateX(' + dx + 'px)' : (anime ? 'translateX(0)' : '');
  if (fantome) { fantome.style.transition = v.style.transition; fantome.style.transform = 'translateX(' + (fantome.dataset.cote * w + dx) + 'px)'; }
}
function conclure(valide) {
  var f = fantome, v = $('#vue'), o = f.dataset.o, w = window.innerWidth, cote = +f.dataset.cote;
  enCours = true;
  placer(valide ? -cote * w : 0, true);
  barre(rang(valide ? o : onglet), true);
  setTimeout(function () {
    if (valide) {
      if (onglet === 'billets') clearInterval(tic);
      onglet = o; v.textContent = ''; v.classList.add('glisse');
      while (f.firstChild) v.appendChild(f.firstChild);
      window.scrollTo(0, 0);
    }
    v.style.transition = 'none'; v.style.transform = '';
    f.remove(); fantome = null; enCours = false;
  }, sobre ? 0 : 390);
}
function aller(o, direct) {
  if (enCours) return;
  if (direct) { clearInterval(tic); onglet = o; barre(rang(o), false); dessiner(); window.scrollTo(0, 0); return; }
  if (o === onglet) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  preparer(o, rang(o) > rang(onglet) ? 1 : -1);
  void fantome.offsetWidth;
  conclure(true);
}
var geste = null;
$('#appli').addEventListener('touchstart', function (e) {
  geste = (enCours || e.touches.length > 1 || e.target.closest('#barre')) ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), sens: null, dx: 0 };
}, { passive: true });
$('#appli').addEventListener('touchmove', function (e) {
  if (!geste) return;
  var dx = e.touches[0].clientX - geste.x, dy = e.touches[0].clientY - geste.y;
  if (!geste.sens) { if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return; geste.sens = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v'; }
  if (geste.sens !== 'h') return;
  e.preventDefault();
  if (!geste.mode) geste.mode = onglet === 'billets' && (sens === 'aller' ? dx < 0 : dx > 0) ? 'sens' : 'page';
  if (geste.mode === 'sens') { tirerSens(dx); return; }
  var cote = dx < 0 ? 1 : -1, cible = ONGLETS[rang(onglet) + cote];
  if (fantome && (!cible || fantome.dataset.o !== cible[0])) { fantome.remove(); fantome = null; }
  if (cible && !fantome) preparer(cible[0], cote);
  geste.dx = cible ? dx : dx / 4;
  placer(geste.dx, false);
  barre(rang(onglet) - (cible ? dx / window.innerWidth : 0), false);
}, { passive: false });
function tirerSens(dx) {
  var z = $('#vue .trajets'), p = $('#vue .sens i'), w = window.innerWidth, aller_ = sens === 'aller';
  var d = aller_ ? Math.min(0, dx) : Math.max(0, dx);
  geste.dx = d;
  z.style.animation = 'none'; z.style.transition = p.style.transition = 'none';
  z.style.transform = 'translateX(' + d * .7 + 'px)';
  z.style.opacity = String(1 - Math.min(.8, Math.abs(d) / w));
  p.style.transform = 'translateX(' + Math.max(0, Math.min(100, (aller_ ? 0 : 100) - d / w * 130)) + '%)';
}
function fin() {
  if (!geste || geste.sens !== 'h') { geste = null; return; }
  var d = geste.dx, vite = Math.abs(d) / Math.max(1, Date.now() - geste.t) > .4 && Math.abs(d) > 30, mode = geste.mode;
  geste = null;
  if (mode === 'sens') {
    if (vite || Math.abs(d) > window.innerWidth * .22) { changerSens(sens === 'aller' ? 'retour' : 'aller'); return; }
    var z = $('#vue .trajets'), p = $('#vue .sens i');
    z.style.transition = DUREE + ',opacity .3s'; z.style.transform = 'translateX(0)'; z.style.opacity = '1';
    p.style.transition = p.style.transform = '';
    return;
  }
  if (fantome) conclure(vite || Math.abs(d) > window.innerWidth * .3); else placer(0, true);
}
$('#appli').addEventListener('touchend', fin);
$('#appli').addEventListener('touchcancel', fin);
function titre(v, t) {
  v.appendChild(el('header', { class: 'tete' }, [el('h1', { text: t }),
    avatar(el('button', { type: 'button', class: 'av av-' + moi[0] + ' petit', 'aria-label': 'Changer de personne', onclick: verrouiller }), moi)]));
}
function verrouiller() { session = null; garder(null); $('#appli').hidden = true; location.reload(); }

/* ---------- fichiers ---------- */
function doc(k) { return D.docs.filter(function (d) { return d.key === k; })[0]; }
function url(d) {
  return prends('files/' + d.f + '.enc').then(function (b) { return ouvre(cle, new Uint8Array(b)); }).then(function (c) {
    var u = URL.createObjectURL(new Blob([c], { type: d.mime })); urls.push(u); return u;
  });
}
function image(k, cls, alt) {
  var i = el('img', { class: cls, alt: alt || '' }), d = doc(k);
  url(d).then(function (u) { i.src = u; }, function () { i.alt = 'Fichier à ouvrir une première fois avec du réseau'; });
  return i;
}
function boutonPdf(k, texte) {
  var d = doc(k + '.pdf'), a = el('a', { class: 'btn gris', text: texte || 'Enregistrer le PDF', download: d.name });
  url(d).then(function (u) { a.href = u; });
  return a;
}
function feuille(t, contenu, courte) {
  var f = $('#feuille'); f.textContent = ''; f.classList.toggle('courte', !!courte);
  f.appendChild(el('div', { class: 'poignee' }));
  f.appendChild(el('div', { class: 'f-tete' }, [el('h2', { text: t }), el('button', { type: 'button', class: 'fermer', 'aria-label': 'Fermer', onclick: function () { f.close(); } })]));
  [].concat(contenu).forEach(function (c) { if (c) f.appendChild(c); });
  f.showModal(); f.scrollTop = 0;
}
$('#feuille').addEventListener('close', function () { urls.forEach(URL.revokeObjectURL); urls = []; if (verrou) { verrou.release(); verrou = null; } });
var verrou;
function billet(e) {
  var c = [];
  var siege = e.sieges && e.sieges[moi];
  if (doc(e.id + '.qr')) c.push(el('div', { class: 'qr' }, [image(e.id + '.qr', '', 'Code du billet'), el('p', { text: e.operateur === 'flix' && e.sieges ? 'Pour vous deux · ' + e.sieges.sofian + ' et ' + e.sieges.jules : NOMS[moi] + (siege ? ' · siège ' + siege : '') })]));
  if (moi === 'sofian' && doc(e.id + '.w1')) c.push(image(e.id + '.w1', 'page'), image(e.id + '.w2', 'page'));
  c.push(image(e.id + '.vue', 'page', 'Billet'), boutonPdf(e.id));
  feuille(e.de.lieu + ' → ' + e.a.lieu, c);
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { verrou = w; }, function () {});
}
function carte(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
function lien(t, h, cls) { return el('a', { class: cls || 'btn gris', href: h, target: '_blank', rel: 'noopener', text: t }); }

/* ---------- billets ---------- */
var MARQUES = { flix: 'FlixBus', sncf: 'SNCF TER', alti: 'Altibus' };
function reste(q) {
  var s = Math.max(0, Math.floor((new Date(q) - new Date()) / 1000)), j = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return j ? [[j, 'j'], [h, 'h'], [m, 'min']] : [[h, 'h'], [m, 'min'], [s % 60, 's']];
}
function vueBillets(v) {
  var it = D.itineraire;
  titre(v, 'Sals ' + NOMS[moi]);
  var suivant = it.etapes.filter(function (e) { return e.type === 'trajet' && new Date(e.quand) > new Date(); })[0];
  if (suivant) {
    var cpt = el('div', { class: 'compte' });
    var peindre = function () { cpt.textContent = ''; reste(suivant.quand).forEach(function (p) { cpt.appendChild(el('span', {}, [el('b', { text: p[0] }), el('small', { text: p[1] })])); }); };
    peindre(); tic = setInterval(peindre, 1000);
    v.appendChild(el('button', { type: 'button', class: 'hero', onclick: function () { billet(suivant); } }, [
      el('strong', { text: suivant.de.lieu + ' → ' + suivant.a.lieu }),
      el('div', { class: 'h-bas' }, [cpt, el('span', { class: 'voir' }, [ico('billet'), 'Billet'])])]));
  }
  var seg = el('div', { class: 'seg sens', 'data-s': sens }, el('i'));
  [['aller', 'Aller'], ['retour', 'Retour']].forEach(function (s) {
    seg.appendChild(el('button', { type: 'button', text: s[1], 'aria-pressed': String(sens === s[0]), onclick: function () { if (sens !== s[0]) changerSens(s[0]); } }));
  });
  v.appendChild(seg);
  var liste = el('div', { class: 'trajets' });
  remplirSens(liste);
  v.appendChild(liste);
}
function remplirSens(z) {
  z.textContent = '';
  D.itineraire.etapes.filter(function (e) { return e.onglet === sens; }).forEach(function (e) { z.appendChild(e.type === 'trajet' ? passe(e) : pause(e)); });
}
function changerSens(s) {
  var v = $('#vue'), seg = v.querySelector('.sens'), z = v.querySelector('.trajets'), cote = s === 'retour' ? 1 : -1;
  sens = s;
  seg.setAttribute('data-s', s);
  seg.firstChild.style.transform = seg.firstChild.style.transition = '';
  [].forEach.call(seg.querySelectorAll('button'), function (b, i) { b.setAttribute('aria-pressed', String((i === 1) === (s === 'retour'))); });
  remplirSens(z);
  z.style.animation = 'none'; z.style.transition = 'none';
  z.style.transform = 'translateX(' + cote * 45 + '%)'; z.style.opacity = '0';
  void z.offsetWidth;
  z.style.transition = DUREE + ',opacity .3s';
  z.style.transform = 'translateX(0)'; z.style.opacity = '1';
}
function passe(e) {
  var siege = e.sieges && e.sieges[moi];
  var plus = el('div', { class: 'plus' });
  plus.appendChild(el('p', {}, [el('b', { text: 'Départ. ' }), e.de.ou]));
  plus.appendChild(el('p', {}, [el('b', { text: 'Arrivée. ' }), e.a.ou]));
  (e.jambes || []).forEach(function (x) { plus.appendChild(el('p', {}, [el('b', { text: x.titre + '. ' }), x.texte])); });
  var ul = el('ul'); (e.savoir || []).forEach(function (t) { ul.appendChild(typeof t === 'string' ? el('li', { text: t }) : el('li', {}, [t.titre, el('ul', {}, t.liste.map(function (x) { return el('li', { text: x }); }))])); }); plus.appendChild(ul);
  var refs = (D.refs[e.id] || []).filter(function (r) { return r.label !== 'Sièges'; });
  if (refs.length) plus.appendChild(el('div', { class: 'refs' }, refs.map(function (r) { return ref(r.label, r.value); })));
  (D.liens[e.id] || []).forEach(function (l) { plus.appendChild(lien(l.label, l.url)); });
  return el('article', { class: 'passe ' + e.operateur }, [
    el('div', { class: 'p-marque' }, [el('b', { text: MARQUES[e.operateur] }), el('span', { text: e.jour })]),
    e.ligne ? schema(e) : el('div', { class: 'p-trajet' }, [
      el('div', {}, [el('strong', { text: e.de.heure }), el('span', { text: e.de.lieu })]),
      el('div', { class: 'p-ligne' }, el('small', { text: e.duree })),
      el('div', {}, [el('strong', { text: e.a.heure }), el('span', { text: e.a.lieu })])]),
    siege ? el('div', { class: 'p-siege' }, [el('span', { text: 'Ton siège' }), el('b', { text: siege })]) : null,
    el('div', { class: 'perfo' }),
    pied(e, plus),
    plus]);
}
var IC = {
  tel: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  pin: '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  doc: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M9 13h6M9 17h6"/>',
  billet: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h1"/>',
  route: '<path d="M20 4L3 11.5l7 2.5 2.500 7z"/>',
  chevron: '<path d="M7 10l5 5 5-5"/>'
};
function ico(n) { var s = el('span', { class: 'ico' }); s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; return s; }
function pied(e, plus) {
  plus.hidden = true;
  var d = el('button', { type: 'button', class: 'b-details', 'aria-expanded': 'false' }, ['Détails', ico('chevron')]);
  d.onclick = function () { plus.hidden = !plus.hidden; d.setAttribute('aria-expanded', String(!plus.hidden)); };
  var y = lien('', e.ligne ? 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(e.de.carte) + '&destination=' + encodeURIComponent(e.a.carte) + '&travelmode=transit' : carte(e.de.carte), 'b-rond');
  y.setAttribute('aria-label', 'Itinéraire'); y.appendChild(ico('route'));
  return el('div', { class: 'p-pied' }, [d, y, el('button', { type: 'button', class: 'b-billet', onclick: function () { billet(e); } }, [ico('billet'), 'Billet'])]);
}
function schema(e) {
  var z = el('div', { class: 'schema' });
  e.ligne.forEach(function (t, i) {
    if (i) z.appendChild(el('div', { class: 'change', text: '⇄  ' + e.changement }));
    z.appendChild(el('div', { class: 'panneau' }, [el('small', { text: t.num + ' · direction' }), el('b', { text: t.dir })]));
    var ol = el('ol');
    t.stops.forEach(function (s, k) { ol.appendChild(el('li', { class: k === 0 || k === t.stops.length - 1 ? 'fort' : null }, [el('time', { text: s[0] }), el('span', { text: s[1] })])); });
    z.appendChild(ol);
  });
  return z;
}
var PIED = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4" r="1.8"/><path d="M10 21l2-6-2.5-2.500L11 8l3 1.500 2 3h3M11 8l-3 2v3M13 15l2.500 2 .500 4"/></svg>';
function pause(e) {
  var i = e.itineraire;
  var h = i ? 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(i.de) + '&destination=' + encodeURIComponent(i.a) + '&travelmode=' + (i.mode || 'transit') : carte(e.lieu);
  var z = el('div', { class: 'liaison' }, el('p', {}, [el('strong', { text: e.gros }), el('span', { text: e.sous })]));
  if (e.chemin) z.appendChild(el('div', { class: 'l-chemin' }, e.chemin.map(function (c) {
    var ic = el('i', { class: c.m === 'pied' ? 'pied' : 'metro' });
    if (c.m === 'pied') ic.innerHTML = PIED; else if (c.m === 'ticket') { ic.className = 'pied'; ic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES.billets + '</svg>'; } else ic.textContent = c.m;
    return el('span', {}, [ic, c.txt, c.prix ? el('em', { class: 'prix', text: c.prix }) : null]);
  })));
  if (e.metro) { var s = schema({ ligne: [e.metro] }); s.className = 'schema metro-s'; z.appendChild(s); }
  var go = lien('', h, 'act gris'); go.appendChild(ico('route')); go.appendChild(document.createTextNode(e.chemin ? 'Itinéraire' : 'Gare'));
  z.appendChild(el('div', { class: 'actions' }, [go, e.extra ? el('a', { class: 'act blanc', href: e.extra.url, target: '_blank', rel: 'noopener' }, [el('img', { src: e.extra.logo, alt: '' }), e.extra.titre + ' · ' + e.extra.texte.replace(' à pied', '')]) : null]));
  if (e.fin) z.appendChild(z.firstChild);
  if (!e.chemin) { var tag = el('span', { class: 'p-tag' }); tag.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>Pause'; z.insertBefore(tag, z.firstChild); }
  return z;
}

/* ---------- infos ---------- */
function bloc(t, enfants, i) {
  var h = el('h2', { text: t });
  return el('section', { class: 'groupe' }, [i ? el('div', { class: 'g-tete' }, [h, i.nodeType ? i : el('button', { type: 'button', class: 'b-i', text: 'i', 'aria-label': 'Plus d’informations', onclick: i })]) : h].concat(enfants));
}
function ref(l, v) { return el('div', { class: 'ref' }, [el('span', { text: l }), el('b', { text: v })]); }
function tel(n) { var a = el('a', { class: 'act gris', href: 'tel:' + n.replace(/\s/g, '') }, [ico('tel'), 'Appeler']); return a; }
function pdfVue(k, t, texte) { return el('button', { type: 'button', class: 'act bleu', onclick: function () { feuille(t, [image(k + '.vue', 'page', t), boutonPdf(k)]); } }, [ico('doc'), texte]); }
var JOURS = [['Lun', '28'], ['Mar', '29'], ['Mer', '30'], ['Jeu', '31'], ['Ven', '1'], ['Sam', '2']];
function frise(retrait) {
  return el('div', { class: 'frise' }, JOURS.map(function (d, i) {
    var r = retrait && !i;
    return el('span', { class: (r ? 'retrait' : 'oui') + (i ? '' : ' lundi') }, [el('small', { text: d[0] }), el('b', { text: d[1] })]);
  }));
}
function duo(a, b) { return el('div', { class: 'actions duo' }, [a, b]); }
function vueInfos(v) {
  var I = D.infos, a = D.assurance, S = I.ski;
  titre(v, 'Infos');
  var plan = el('a', { class: 'plan', href: carte(I.logement.carte), target: '_blank', rel: 'noopener', 'aria-label': 'Ouvrir le chalet dans Google Maps' }, [el('img', { src: D.img.plan, alt: 'Plan autour du chalet' }), el('small', { text: '© OpenStreetMap' })]);
  v.appendChild(el('section', { class: 'groupe chalet' }, [el('div', {}, [el('h2', { text: I.logement.titre }), el('p', { text: I.logement.texte })]), plan]));
  var ou = lien('', carte(S.carte), 'b-i'); ou.setAttribute('aria-label', 'Aller au magasin'); ou.appendChild(ico('pin'));
  v.appendChild(bloc(S.titre, [
    el('p', {}, el('b', { text: S.magasin })),
    frise(true), el('p', { class: 'doux', text: 'Retrait le 28 dès 16h' }), el('p', { text: S.perso[moi] }),
    ref('Réservation', S.ref), duo(pdfVue('ski', S.titre, 'Bon'), tel(S.tel))], ou));
  v.appendChild(bloc(I.forfait.titre, [frise(false), ref('Commande', I.forfait.ref),
    duo(pdfVue('forfait', I.forfait.titre, 'Facture'), tel(I.forfait.tel))]));
  if (moi === 'sofian') {
    var rec = el('div', { class: 'recus' });
    I.comptes.recus.forEach(function (r) { rec.appendChild(el('button', { type: 'button', class: 'act gris', text: r[1], onclick: function () { feuille(r[1], [image(r[0] + '.vue', 'page', r[1]), boutonPdf(r[0])]); } })); });
    v.appendChild(bloc(I.comptes.titre, [el('p', { text: I.comptes.texte }), rec]));
  }
  if (a) {
    var liste = function (t) { return el('ul', {}, t.map(function (x) { return el('li', { text: x }); })); };
    var rem = lien('Remboursement', a.lien, 'act bleu');
    v.appendChild(bloc(D.itineraire.assuranceTitre, [duo(rem, tel(a.tel))], function () {
      feuille('Assurance', [el('p', {}, el('b', { text: a.garantie })), el('p', { text: 'Couvert' }), liste(a.couvre), el('p', { text: 'Non couvert' }), liste(a.necouvre), ref('Contrat', a.contrat)], true);
    }));
  }
  v.appendChild(el('button', { type: 'button', class: 'verrou', text: 'Se déconnecter', onclick: verrouiller }));
}

/* ---------- démarrage ---------- */
ecrire('carnet7', null);
var mem = reprendre();
if (mem) { choisir(mem[0]); occupe = true; $('#code-msg').textContent = 'Ouverture…';
  var fini = function () { occupe = false; document.documentElement.classList.remove('auto'); };
  deverrouiller(mem[0], mem[1]).then(fini, function (e) { fini(); if (e && e.name === 'OperationError') garder(null); $('#code-msg').textContent = 'Entre ton code'; }); }
else document.documentElement.classList.remove('auto');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
