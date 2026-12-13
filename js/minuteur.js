import { montrer, $, aller } from './ui.js';

// Minuteur libre : chrono, compte à rebours et intervalles (tabata, HIIT).
// Les durées se calculent avec l'horloge (Date.now) pour rester justes même si l'écran se met en veille.
const PRESETS = { tabata: { travail: 20, repos: 10, tours: 8 }, hiit: { travail: 40, repos: 20, tours: 10 }, emom: { travail: 50, repos: 10, tours: 10 } };
const NOMS = { tabata: 'Tabata', hiit: 'HIIT', emom: 'Chaque minute' };

let mode = 'chrono', raf, wakeLock, audio;
let ch = { debut: 0, cumul: 0, en_cours: false, tours: [] };           // chrono
let mi = { total: 120, fin: 0, reste: 120, en_cours: false };          // minuteur
let it = { cfg: { ...PRESETS.tabata }, tour: 1, phase: 'prepa', fin: 0, reste: 0, en_cours: false, fini: false };   // intervalles

const fmt = ms => {
  const t = Math.max(0, Math.ceil(ms / 1000) - 0), m = Math.floor(t / 60), s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};
const fmtChrono = ms => {
  const c = Math.floor(ms / 10) % 100, t = Math.floor(ms / 1000), m = Math.floor(t / 60), s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}<small>,${String(c).padStart(2, '0')}</small>`;
};

function bip(freq = 880, duree = 0.2) {
  navigator.vibrate?.(duree * 1000);
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; g.gain.value = 0.2;
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + duree);
  } catch { /* pas de son disponible */ }
}

const garderEcran = () => navigator.wakeLock?.request('screen').then(w => wakeLock = w).catch(() => {});
const libererEcran = () => { wakeLock?.release().catch(() => {}); wakeLock = null; };
const enCours = () => ch.en_cours || mi.en_cours || it.en_cours;

export function afficherMinuteur() {
  montrer('minuteur');
  cadre();
  rendre();
}

function cadre() {
  $('mn').innerHTML = `
    <header class="entete"><button class="retour solo-mobile" data-aller="entrainement" aria-label="Retour">←</button><h2>Minuteur libre</h2><span class="vide"></span></header>
    <div class="chips mn-modes" role="tablist">
      ${[['chrono', 'Chrono'], ['minuteur', 'Minuteur'], ['inter', 'Intervalles']].map(([k, v]) =>
        `<button class="chip${mode === k ? ' actif' : ''}" role="tab" aria-selected="${mode === k}" data-mode="${k}">${v}</button>`).join('')}
    </div>
    <div id="mn-corps" class="mn-corps"></div>`;
  $('mn').querySelectorAll('[data-aller]').forEach(b => b.onclick = () => { arreterTout(); aller(b.dataset.aller); });
  $('mn').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    if (enCours() && !confirm('Arrêter le minuteur en cours ?')) return;
    arreterTout(); mode = b.dataset.mode; cadre(); rendre();
  });
}

function arreterTout() {
  cancelAnimationFrame(raf);
  ch = { debut: 0, cumul: 0, en_cours: false, tours: [] };
  mi = { ...mi, fin: 0, reste: mi.total, en_cours: false };
  it = { cfg: it.cfg, tour: 1, phase: 'prepa', fin: 0, reste: 0, en_cours: false, fini: false };
  libererEcran();
}

function rendre() {
  const c = $('mn-corps'); if (!c) return;
  if (mode === 'chrono') rendreChrono(c);
  else if (mode === 'minuteur') rendreMinuteur(c);
  else rendreInter(c);
}

// ---------- Chrono ----------
function rendreChrono(c) {
  const ms = ch.cumul + (ch.en_cours ? Date.now() - ch.debut : 0);
  if (!$('mn-chrono')) {
    c.innerHTML = `
      <div class="mn-grand" id="mn-chrono" role="timer" aria-live="off"></div>
      <div class="mn-actions">
        <button class="btn grand" id="mn-go"></button>
        <button class="btn secondaire" id="mn-tour">Tour</button>
        <button class="btn secondaire" id="mn-reset">Remettre à zéro</button>
      </div>
      <ol class="mn-tours" id="mn-tours" reversed></ol>`;
    $('mn-go').onclick = () => {
      if (ch.en_cours) { ch.cumul += Date.now() - ch.debut; ch.en_cours = false; libererEcran(); }
      else { ch.debut = Date.now(); ch.en_cours = true; garderEcran(); boucle(); }
      majChrono();
    };
    $('mn-tour').onclick = () => { if (!ch.en_cours) return; const t = ch.cumul + Date.now() - ch.debut; ch.tours.unshift({ total: t, delta: t - (ch.tours[0]?.total ?? 0) }); majChrono(); };
    $('mn-reset').onclick = () => { arreterTout(); rendreChrono($('mn-corps')); };
  }
  majChrono(ms);
}
function majChrono(msForce) {
  const ms = msForce ?? ch.cumul + (ch.en_cours ? Date.now() - ch.debut : 0);
  $('mn-chrono').innerHTML = fmtChrono(ms);
  $('mn-go').textContent = ch.en_cours ? 'Pause' : ms > 0 ? 'Reprendre' : 'Démarrer';
  $('mn-tour').disabled = !ch.en_cours;
  $('mn-reset').hidden = ms === 0;
  $('mn-tours').innerHTML = ch.tours.map(t => `<li><span>${fmtChrono(t.delta)}</span><b>${fmtChrono(t.total)}</b></li>`).join('');
}

// ---------- Minuteur ----------
function rendreMinuteur(c) {
  if (!$('mn-minuteur')) {
    c.innerHTML = `
      <div class="mn-grand" id="mn-minuteur" role="timer" aria-live="off"></div>
      <div class="chips mn-presets" id="mn-presets">${[1, 2, 3, 5, 10, 15].map(m => `<button class="chip" data-s="${m * 60}">${m} min</button>`).join('')}</div>
      <div class="mn-perso">
        <label>Minutes <input type="number" id="mn-min" min="0" max="180" inputmode="numeric"></label>
        <label>Secondes <input type="number" id="mn-sec" min="0" max="59" inputmode="numeric"></label>
      </div>
      <div class="mn-actions"><button class="btn grand" id="mn-go"></button><button class="btn secondaire" id="mn-reset">Remettre à zéro</button></div>`;
    const regler = s => { if (mi.en_cours) return; mi.total = mi.reste = Math.max(1, s); $('mn-min').value = Math.floor(mi.total / 60); $('mn-sec').value = mi.total % 60; majMinuteur(); };
    $('mn-presets').querySelectorAll('[data-s]').forEach(b => b.onclick = () => regler(+b.dataset.s));
    const saisie = () => regler((+$('mn-min').value || 0) * 60 + Math.min(59, +$('mn-sec').value || 0));
    $('mn-min').onchange = $('mn-sec').onchange = saisie;
    $('mn-go').onclick = () => {
      if (mi.en_cours) { mi.reste = Math.max(0, mi.fin - Date.now()) / 1000; mi.en_cours = false; libererEcran(); }
      else { if (mi.reste <= 0) mi.reste = mi.total; mi.fin = Date.now() + mi.reste * 1000; mi.en_cours = true; garderEcran(); boucle(); bip(660, 0.1); }
      majMinuteur();
    };
    $('mn-reset').onclick = () => { arreterTout(); rendreMinuteur($('mn-corps')); };
    $('mn-min').value = Math.floor(mi.total / 60); $('mn-sec').value = mi.total % 60;
  }
  majMinuteur();
}
function majMinuteur() {
  const ms = mi.en_cours ? mi.fin - Date.now() : mi.reste * 1000;
  $('mn-minuteur').textContent = fmt(ms);
  $('mn-go').textContent = mi.en_cours ? 'Pause' : mi.reste < mi.total && mi.reste > 0 ? 'Reprendre' : 'Démarrer';
  $('mn-reset').hidden = !mi.en_cours && mi.reste === mi.total;
  $('mn-presets').querySelectorAll('[data-s]').forEach(b => b.classList.toggle('actif', +b.dataset.s === mi.total));
  $('mn-presets').classList.toggle('inactif', mi.en_cours);
  $('mn-minuteur').classList.toggle('fini', !mi.en_cours && mi.reste <= 0);
}

// ---------- Intervalles ----------
function rendreInter(c) {
  if (!$('mn-inter')) {
    const p = it.cfg;
    c.innerHTML = `
      <div class="mn-inter" id="mn-inter" data-phase="prepa" role="timer" aria-live="off">
        <p class="mn-phase" id="mn-phase"></p>
        <div class="mn-grand" id="mn-reste"></div>
        <p class="aide centre" id="mn-tour-info"></p>
      </div>
      <div class="chips mn-presets" id="mn-presets">${Object.keys(PRESETS).map(k => `<button class="chip" data-p="${k}">${NOMS[k]}</button>`).join('')}</div>
      <div class="mn-perso trois">
        <label>Travail (s) <input type="number" id="mn-t" min="5" max="600" value="${p.travail}" inputmode="numeric"></label>
        <label>Repos (s) <input type="number" id="mn-r" min="0" max="600" value="${p.repos}" inputmode="numeric"></label>
        <label>Tours <input type="number" id="mn-n" min="1" max="50" value="${p.tours}" inputmode="numeric"></label>
      </div>
      <p class="aide centre" id="mn-total"></p>
      <div class="mn-actions"><button class="btn grand" id="mn-go"></button><button class="btn secondaire" id="mn-reset">Arrêter</button></div>`;
    const lire = () => { if (it.en_cours) return; it.cfg = { travail: Math.max(5, +$('mn-t').value || 20), repos: Math.max(0, +$('mn-r').value || 0), tours: Math.max(1, +$('mn-n').value || 1) }; majInter(); };
    $('mn-t').onchange = $('mn-r').onchange = $('mn-n').onchange = lire;
    $('mn-presets').querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      if (it.en_cours) return;
      it.cfg = { ...PRESETS[b.dataset.p] }; $('mn-t').value = it.cfg.travail; $('mn-r').value = it.cfg.repos; $('mn-n').value = it.cfg.tours; majInter();
    });
    $('mn-go').onclick = () => {
      if (it.en_cours) { it.reste = Math.max(0, it.fin - Date.now()) / 1000; it.en_cours = false; libererEcran(); majInter(); return; }
      if (it.fini) { it.fini = false; it.tour = 1; it.phase = 'prepa'; it.reste = 0; }
      if (it.phase === 'prepa' && !it.reste) it.reste = 5;
      it.fin = Date.now() + it.reste * 1000; it.en_cours = true; garderEcran(); boucle(); bip(660, 0.1); majInter();
    };
    $('mn-reset').onclick = () => { arreterTout(); rendreInter($('mn-corps')); };
  }
  majInter();
}
const duree = () => it.phase === 'travail' ? it.cfg.travail : it.phase === 'repos' ? it.cfg.repos : 5;

function majInter() {
  if (!$('mn-inter')) return;
  const { travail, repos, tours } = it.cfg;
  const ms = it.en_cours ? it.fin - Date.now() : it.reste * 1000;
  $('mn-inter').dataset.phase = it.fini ? 'fini' : it.phase;
  $('mn-phase').textContent = it.fini ? 'Terminé, bien joué' : { prepa: it.en_cours ? 'Prépare-toi' : 'Prêt ?', travail: 'Travail', repos: 'Repos' }[it.phase];
  $('mn-reste').textContent = it.fini ? '0:00' : it.phase === 'prepa' && !it.en_cours && !it.reste ? fmt(travail * 1000) : fmt(ms);
  $('mn-tour-info').textContent = it.phase === 'prepa' && !it.en_cours ? '' : `Tour ${it.tour} sur ${tours}`;
  const total = tours * travail + (tours - 1) * repos;
  $('mn-total').textContent = `${tours} tour${tours > 1 ? 's' : ''}, durée totale ${fmt(total * 1000)}`;
  $('mn-go').textContent = it.en_cours ? 'Pause' : it.fini ? 'Recommencer' : it.phase !== 'prepa' || it.reste ? 'Reprendre' : 'Démarrer';
  $('mn-reset').hidden = !it.en_cours && it.phase === 'prepa' && !it.reste && !it.fini;
  $('mn-presets').classList.toggle('inactif', it.en_cours || (it.phase !== 'prepa'));
  $('mn-presets').querySelectorAll('[data-p]').forEach(b => { const p = PRESETS[b.dataset.p]; b.classList.toggle('actif', p.travail === travail && p.repos === repos && p.tours === tours); });
}

let dernierBip = -1;
function avancerInter() {
  const reste = Math.ceil((it.fin - Date.now()) / 1000);
  if (reste <= 3 && reste > 0 && reste !== dernierBip) { dernierBip = reste; bip(520, 0.08); }
  if (it.fin - Date.now() > 0) return;
  dernierBip = -1;
  if (it.phase === 'prepa') { it.phase = 'travail'; bip(980, 0.35); }
  else if (it.phase === 'travail') {
    if (it.tour >= it.cfg.tours) { it.en_cours = false; it.fini = true; it.phase = 'prepa'; it.reste = 0; libererEcran(); bip(880, 0.6); return; }
    if (it.cfg.repos > 0) { it.phase = 'repos'; bip(660, 0.25); } else { it.tour++; bip(980, 0.35); }
  } else { it.phase = 'travail'; it.tour++; bip(980, 0.35); }
  it.fin = Date.now() + duree() * 1000;
}

function boucle() {
  cancelAnimationFrame(raf);
  const pas = () => {
    if (!$('mn-corps') || $('minuteur').hidden) return;
    if (mode === 'chrono' && ch.en_cours) majChrono();
    else if (mode === 'minuteur' && mi.en_cours) {
      if (mi.fin - Date.now() <= 0) { mi.en_cours = false; mi.reste = 0; libererEcran(); bip(880, 0.6); setTimeout(() => bip(880, 0.6), 700); }
      majMinuteur();
    } else if (mode === 'inter' && it.en_cours) { avancerInter(); majInter(); }
    if (enCours()) raf = requestAnimationFrame(pas);
  };
  raf = requestAnimationFrame(pas);
}
