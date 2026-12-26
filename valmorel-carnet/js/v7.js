(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var D, cle, moi, onglet = 'billets', sens = 'aller', jour, tic, urls = [];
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
    .then(function (c) { D = JSON.parse(new TextDecoder().decode(c)); moi = u; ecrire('carnet7', JSON.stringify([u, code])); ecrire('carnet-mdp', null); entrer(); });
}

/* ---------- porte ---------- */
var choisi, code = '', occupe = false;
function points() { [].forEach.call($('#points').children, function (p, i) { p.className = i < code.length ? 'plein' : ''; }); }
function choisir(u) {
  choisi = u; code = ''; points();
  $('#qui').hidden = true; $('#code').hidden = false;
  $('#code-nom').textContent = NOMS[u]; $('#code-av').textContent = NOMS[u][0]; $('#code-av').className = 'av av-' + u[0];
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
[].forEach.call(document.querySelectorAll('.profil'), function (b) { b.onclick = function () { choisir(b.dataset.u); }; });
$('#retour').onclick = function () { $('#code').hidden = true; $('#qui').hidden = false; code = ''; };
['1','2','3','4','5','6','7','8','9','','0','⌫'].forEach(function (n) {
  $('#clavier').appendChild(n === '' ? el('span') : el('button', { type: 'button', text: n, class: n === '⌫' ? 'eff' : null, 'aria-label': n === '⌫' ? 'Effacer' : n, onclick: function () { if (n === '⌫') { if (!occupe) { code = code.slice(0, -1); points(); } } else taper(n); } }));
});
document.addEventListener('keydown', function (e) { if ($('#code').hidden || $('#porte').hidden) return; if (/^\d$/.test(e.key)) taper(e.key); if (e.key === 'Backspace') { code = code.slice(0, -1); points(); } });

/* ---------- application ---------- */
var ICONES = {
  billets: '<path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.500a2.500 2.500 0 0 0 0-5z"/><path d="M14 6v2m0 3v2m0 3v2"/>',
  sac: '<path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 5.500V4.500A1.500 1.500 0 0 1 10.500 3h3A1.500 1.500 0 0 1 15 4.500v1M9 21v-6h6v6M9 11h6"/>',
  matin: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v2.500M11.500 3v2.500"/>',
  infos: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};
var ONGLETS = [['billets', 'Billets'], ['sac', 'Sac'], ['matin', 'Matin'], ['infos', 'Infos']];
function entrer() {
  $('#porte').hidden = true; $('#appli').hidden = false;
  var b = $('#barre'); b.textContent = '';
  ONGLETS.forEach(function (o) {
    var x = el('button', { type: 'button', 'data-o': o[0], onclick: function () { aller(o[0]); } });
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[o[0]] + '</svg><span>' + o[1] + '</span>';
    b.appendChild(x);
  });
  var auj = new Date().toLocaleDateString('sv');
  jour = D.repas.jours.some(function (j) { return j[0] === auj; }) ? auj : D.repas.jours[0][0];
  sens = new Date() > new Date(D.itineraire.etapes.filter(function (e) { return e.id === 's5'; })[0].quand) ? 'retour' : 'aller';
  aller('billets', true);
}
function remplir(v, nom) {
  v.textContent = '';
  ({ billets: vueBillets, sac: vueSac, matin: vueMatin, infos: vueInfos })[nom](v);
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
  var cote = dx < 0 ? 1 : -1, cible = ONGLETS[rang(onglet) + cote];
  if (fantome && (!cible || fantome.dataset.o !== cible[0])) { fantome.remove(); fantome = null; }
  if (cible && !fantome) preparer(cible[0], cote);
  geste.dx = cible ? dx : dx / 4;
  placer(geste.dx, false);
  barre(rang(onglet) - (cible ? dx / window.innerWidth : 0), false);
}, { passive: false });
function fin() {
  if (!geste || geste.sens !== 'h') { geste = null; return; }
  var d = geste.dx, vite = Math.abs(d) / Math.max(1, Date.now() - geste.t) > .4 && Math.abs(d) > 30;
  geste = null;
  if (fantome) conclure(vite || Math.abs(d) > window.innerWidth * .3); else placer(0, true);
}
$('#appli').addEventListener('touchend', fin);
$('#appli').addEventListener('touchcancel', fin);
function titre(v, sur, t) {
  v.appendChild(el('header', { class: 'tete' }, [el('div', {}, [el('p', { class: 'sur', text: sur }), el('h1', { text: t })]),
    el('button', { type: 'button', class: 'av av-' + moi[0] + ' petit', text: NOMS[moi][0], 'aria-label': 'Changer de personne', onclick: verrouiller })]));
}
function verrouiller() { ecrire('carnet7', null); location.reload(); }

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
function feuille(t, contenu) {
  var f = $('#feuille'); f.textContent = '';
  f.appendChild(el('div', { class: 'poignee' }));
  f.appendChild(el('div', { class: 'f-tete' }, [el('h2', { text: t }), el('button', { type: 'button', class: 'fermer', text: 'OK', onclick: function () { f.close(); } })]));
  [].concat(contenu).forEach(function (c) { if (c) f.appendChild(c); });
  f.showModal(); f.scrollTop = 0;
}
$('#feuille').addEventListener('close', function () { urls.forEach(URL.revokeObjectURL); urls = []; if (verrou) { verrou.release(); verrou = null; } });
var verrou;
function billet(e) {
  var c = [];
  var siege = e.sieges && e.sieges[moi];
  if (doc(e.id + '.qr')) c.push(el('div', { class: 'qr' }, [image(e.id + '.qr', '', 'Code du billet'), el('p', {}, [NOMS[moi], siege ? ' · siège ' + siege : ''])]));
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
  titre(v, 'Salut ' + NOMS[moi], it.titre);
  var suivant = it.etapes.filter(function (e) { return e.type === 'trajet' && new Date(e.quand) > new Date(); })[0];
  if (suivant) {
    var cpt = el('div', { class: 'compte' });
    var peindre = function () { cpt.textContent = ''; reste(suivant.quand).forEach(function (p) { cpt.appendChild(el('span', {}, [el('b', { text: p[0] }), el('small', { text: p[1] })])); }); };
    peindre(); tic = setInterval(peindre, 1000);
    v.appendChild(el('button', { type: 'button', class: 'hero', onclick: function () { billet(suivant); } }, [
      el('span', { class: 'sur', text: 'Prochain départ · ' + suivant.jour }), el('strong', { text: suivant.de.lieu + ' → ' + suivant.a.lieu }), cpt,
      el('span', { class: 'voir' }, [ico('billet'), 'Billet'])]));
  }
  var seg = el('div', { class: 'seg' });
  [['aller', 'Aller'], ['retour', 'Retour']].forEach(function (s) {
    seg.appendChild(el('button', { type: 'button', text: s[1], 'aria-pressed': String(sens === s[0]), onclick: function () { sens = s[0]; var y = window.scrollY; clearInterval(tic); dessiner(); window.scrollTo(0, y); } }));
  });
  v.appendChild(seg);
  it.etapes.filter(function (e) { return e.onglet === sens; }).forEach(function (e) { v.appendChild(e.type === 'trajet' ? passe(e) : pause(e)); });
}
function passe(e) {
  var siege = e.sieges && e.sieges[moi];
  var plus = el('div', { class: 'plus' });
  plus.appendChild(el('p', {}, [el('b', { text: 'Départ. ' }), e.de.ou]));
  plus.appendChild(el('p', {}, [el('b', { text: 'Arrivée. ' }), e.a.ou]));
  (e.jambes || []).forEach(function (x) { plus.appendChild(el('p', {}, [el('b', { text: x.titre + '. ' }), x.texte])); });
  var ul = el('ul'); (e.savoir || []).forEach(function (t) { ul.appendChild(typeof t === 'string' ? el('li', { text: t }) : el('li', {}, [t.titre, el('ul', {}, t.liste.map(function (x) { return el('li', { text: x }); }))])); }); plus.appendChild(ul);
  (D.refs[e.id] || []).forEach(function (r) { if (r.label !== 'Sièges') plus.appendChild(el('div', { class: 'ref' }, [el('span', { text: r.label }), el('b', { text: r.value })])); });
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
  var z = el('div', { class: 'liaison' }, el('div', { class: 'l-tete' }, [el('p', {}, [el('strong', { text: e.gros }), el('span', { text: e.sous })]), lien(e.chemin ? 'Itinéraire' : 'Gare', h, 'mini')]));
  if (e.chemin) z.appendChild(el('div', { class: 'l-chemin' }, e.chemin.map(function (c) {
    var ic = el('i', { class: c.m === 'pied' ? 'pied' : 'metro' });
    if (c.m === 'pied') ic.innerHTML = PIED; else ic.textContent = c.m;
    return el('span', {}, [ic, c.txt]);
  })));
  if (e.extra) z.appendChild(el('a', { class: 'magasin', href: e.extra.url, target: '_blank', rel: 'noopener' }, [el('img', { src: e.extra.logo, alt: '' }), el('p', {}, [el('strong', { text: e.extra.titre }), el('span', { text: e.extra.texte })]), el('em', { text: 'Y aller' })]));
  return z;
}

/* ---------- sac à dos ---------- */
function choix() { var c = D.repas[moi].choix; return c ? (c.options.filter(function (o) { return o.v === lire('carnet7-' + c.cle); })[0] || c.options[0]) : null; }
function jours(v, liste, f) {
  var z = el('div', { class: 'jours' });
  liste.forEach(function (j) {
    z.appendChild(el('button', { type: 'button', 'aria-pressed': String(j[0] === jour), 'data-j': j[0], onclick: function () { jour = j[0]; f(); } }, [el('small', { text: j[1] }), el('b', { text: j[2] })]));
  });
  v.appendChild(z);
}
function vueSac(v) {
  var R = D.repas, P = R[moi];
  if (!R.jours.some(function (j) { return j[0] === jour; })) jour = R.jours[0][0];
  titre(v, R.titres.midi, R.titres.sac);
  jours(v, R.jours, dessiner);
  var ch = choix();
  if (P.choix) {
    var seg = el('div', { class: 'seg' });
    P.choix.options.forEach(function (o) { seg.appendChild(el('button', { type: 'button', text: o.nom, 'aria-pressed': String(o.v === ch.v), onclick: function () { ecrire('carnet7-' + P.choix.cle, o.v); dessiner(); } })); });
    v.appendChild(seg);
  }
  var cleJour = 'carnet7-sac-' + moi + '-' + jour, dedans = {};
  try { dedans = JSON.parse(lire(cleJour)) || {}; } catch (e) {}
  var objets = P.sac.map(function (o) { return { id: o.id, q: o.q, detail: o.detail, nom: o.nom === '@pain' ? ch.nom : o.nom, img: o.img === '@pain' ? ch.img : o.img }; });
  var halo = el('div', { class: 'halo' }), ombre = el('div', { class: 'ombre' });
  var sac = el('img', { class: 'sac', src: D.img.sac, alt: 'Sac à dos' });
  var anneau = el('div', { class: 'anneau' }, el('b'));
  var scene = el('div', { class: 'scene n' + objets.length }, [halo, ombre, sac, anneau]);
  var liste = el('div', { class: 'contenu' });
  var etat = el('p', { class: 'etat' });
  var tout = el('button', { type: 'button', class: 'btn plein' });
  var pieces = objets.map(function (o, i) {
    var p = el('button', { type: 'button', class: 'objet', 'aria-label': o.nom }, [el('span', { class: 'flotte' }, [el('img', { src: D.img[o.img], alt: '' }), o.q > 1 ? el('i', { text: '×' + o.q }) : null])]);
    var a = -90 + (i + .5) * 360 / objets.length;
    p.style.setProperty('--x', (Math.cos(a * Math.PI / 180) * 37).toFixed(1));
    p.style.setProperty('--y', (Math.sin(a * Math.PI / 180) * 39).toFixed(1));
    p.style.setProperty('--d', (i * 70) + 'ms');
    p.style.setProperty('--f', (-i * .9) + 's');
    var ligne = el('button', { type: 'button', class: 'ligne' }, [el('img', { src: D.img[o.img], alt: '' }),
      el('span', {}, [el('b', { text: (o.q > 1 ? o.q + ' × ' : '') + o.nom }), o.detail ? el('small', { text: o.detail }) : null]), el('em')]);
    p.onclick = ligne.onclick = function () { dedans[o.id] = !dedans[o.id]; maj(true); };
    scene.appendChild(p); liste.appendChild(ligne);
    return { o: o, p: p, l: ligne };
  });
  function maj(bouge) {
    var n = 0;
    pieces.forEach(function (x) {
      var d = !!dedans[x.o.id]; if (d) n++;
      x.p.classList.toggle('range', d); x.l.classList.toggle('range', d); x.l.setAttribute('aria-pressed', String(d));
    });
    var fini = n === pieces.length;
    scene.classList.toggle('fini', fini);
    anneau.style.setProperty('--p', n / pieces.length);
    anneau.firstChild.textContent = fini ? '✓' : n + '/' + pieces.length;
    etat.textContent = fini ? 'Sac prêt. Bonne glisse !' : 'Touche un objet pour le mettre dans le sac.';
    tout.textContent = fini ? 'Vider le sac' : 'Tout ranger';
    ecrire(cleJour, JSON.stringify(dedans));
    if (bouge) {
      setTimeout(function () { sac.classList.remove('avale'); void sac.offsetWidth; sac.classList.add('avale'); }, sobre ? 0 : 330);
      if (navigator.vibrate) navigator.vibrate(fini ? [15, 60, 25] : 12);
    }
  }
  tout.onclick = function () {
    var fini = pieces.every(function (x) { return dedans[x.o.id]; });
    pieces.forEach(function (x, i) { setTimeout(function () { dedans[x.o.id] = !fini; maj(true); }, sobre ? 0 : i * 140); });
  };
  v.appendChild(scene); v.appendChild(etat); v.appendChild(liste); v.appendChild(tout);
  maj(false);
  scene.classList.add('depart');
  requestAnimationFrame(function () { requestAnimationFrame(function () { scene.classList.remove('depart'); }); });
  if (P.manque) {
    var m = el('section', { class: 'groupe' }, [el('h2', { text: P.manque.titre }), el('p', { class: 'doux', text: P.manque.note })]);
    P.manque.lignes.forEach(function (l) { m.appendChild(el('div', { class: 'besoin' }, [el('span', {}, [el('b', { text: l[0] }), el('small', { text: l[1] })]), el('em', { class: l[2] === 'OK' ? 'ok' : 'ko', text: l[2] })])); });
    v.appendChild(m);
  }
}

/* ---------- matin ---------- */
function vueMatin(v) {
  var R = D.repas, P = R[moi].matin;
  if (!R.matins.some(function (j) { return j[0] === jour; })) jour = R.matins[0][0];
  titre(v, 'Chaque matin', R.titres.matin);
  if (P.fixe) {
    var z = el('div', { class: 'assiettes' });
    P.fixe.forEach(function (o, i) { var c = el('figure', {}, [el('img', { src: D.img[o.img], alt: '' }), el('figcaption', { text: o.nom })]); c.style.setProperty('--d', i * 120 + 'ms'); z.appendChild(c); });
    v.appendChild(z);
    return;
  }
  jours(v, R.matins, dessiner);
  var k = 'carnet7-matin-' + jour, sel;
  try { sel = JSON.parse(lire(k)); } catch (e) {}
  if (!sel) { sel = {}; P.compose.forEach(function (o) { sel[o.id] = !!o.on; }); }
  var table = el('div', { class: 'plateau' }), grille = el('div', { class: 'grille' });
  function maj(nouveau) {
    table.textContent = '';
    P.compose.forEach(function (o) { if (sel[o.id]) table.appendChild(el('img', { src: D.img[o.img], alt: o.nom, class: o.id === nouveau ? 'pose' : '' })); });
    if (!table.children.length) table.appendChild(el('p', { class: 'doux', text: 'Plateau vide' }));
    [].forEach.call(grille.children, function (b) { b.setAttribute('aria-pressed', String(!!sel[b.dataset.id])); });
    ecrire(k, JSON.stringify(sel));
  }
  P.compose.forEach(function (o) {
    grille.appendChild(el('button', { type: 'button', class: 'carte-choix', 'data-id': o.id, onclick: function () {
      var on = !sel[o.id];
      if (on && o.groupe) P.compose.forEach(function (x) { if (x.groupe === o.groupe) sel[x.id] = false; });
      sel[o.id] = on; maj(on ? o.id : null);
    } }, [el('img', { src: D.img[o.img], alt: '' }), el('span', { text: o.nom })]));
  });
  v.appendChild(table); v.appendChild(el('h2', { class: 'inter', text: 'Compose' })); v.appendChild(grille); maj();
}

/* ---------- infos ---------- */
function bloc(t, enfants) { return el('section', { class: 'groupe' }, [el('h2', { text: t })].concat(enfants)); }
function tel(n) { return el('a', { class: 'btn gris', href: 'tel:' + n.replace(/\s/g, ''), text: 'Appeler ' + n }); }
function pdfVue(k, t, texte) { return el('button', { type: 'button', class: 'btn plein', text: texte, onclick: function () { feuille(t, [image(k + '.vue', 'page', t), boutonPdf(k)]); } }); }
function vueInfos(v) {
  var I = D.infos, a = D.assurance;
  titre(v, 'Sur place', 'Infos');
  v.appendChild(bloc(I.logement.titre, [el('p', { text: I.logement.texte }), lien('Voir sur la carte', carte(I.logement.carte))]));
  v.appendChild(bloc(I.ski.titre, [el('p', { text: I.ski.texte }), el('p', {}, [el('b', { text: 'Pour toi : ' }), I.ski.perso[moi]]),
    el('div', { class: 'ref' }, [el('span', { text: 'Réservation' }), el('b', { text: I.ski.ref })]), el('p', { class: 'doux', text: I.ski.note }),
    pdfVue('ski', I.ski.titre, 'Bon de réservation'), lien('Aller au magasin', carte(I.ski.carte)), tel(I.ski.tel)]));
  v.appendChild(bloc(I.forfait.titre, [el('p', { text: I.forfait.texte }), el('div', { class: 'ref' }, [el('span', { text: 'Commande' }), el('b', { text: I.forfait.ref })]),
    pdfVue('forfait', I.forfait.titre, 'Voir la facture'), tel(I.forfait.tel)]));
  var rec = el('div', { class: 'recus' });
  I.comptes.recus.forEach(function (r) { rec.appendChild(el('button', { type: 'button', class: 'btn gris', text: r[1], onclick: function () { feuille(r[1], [image(r[0] + '.vue', 'page', r[1]), boutonPdf(r[0])]); } })); });
  v.appendChild(bloc(I.comptes.titre, [el('p', { text: I.comptes.texte }), el('p', { class: 'doux', text: 'Reçus' }), rec]));
  if (a) v.appendChild(bloc(D.itineraire.assuranceTitre, [el('p', { text: a.garantie + ' : ' + a.couvre.join(', ').toLowerCase() + '.' }),
    el('div', { class: 'ref' }, [el('span', { text: 'Contrat' }), el('b', { text: a.contrat })]), lien('Demander un remboursement', a.lien), tel(a.tel)]));
  v.appendChild(el('button', { type: 'button', class: 'btn rouge', text: 'Verrouiller le carnet', onclick: verrouiller }));
}

/* ---------- démarrage ---------- */
var mem; try { mem = JSON.parse(lire('carnet7')); } catch (e) {}
if (mem) { choisir(mem[0]); occupe = true; $('#code-msg').textContent = 'Ouverture…';
  deverrouiller(mem[0], mem[1]).then(function () { occupe = false; }, function () { occupe = false; ecrire('carnet7', null); $('#code-msg').textContent = 'Entre ton code'; }); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
