import { sb, lundi } from './supabase.js';
import { montrer, $ } from './ui.js';
import { OBJECTIFS, evaluer } from './objectifs.js';

const etat = { prenom: '', age: null, niveau: null, test: null, objectifs: [], nb: 3, duree: 30 };
let etapes = [], i = 0, uid = null, profilExistant = null, surFin = null;

// profil = null → onboarding complet ; sinon on redemande seulement objectifs + dispo (nouvelle semaine)
export function lancerOnboarding(userId, profil, onFini) {
  uid = userId;
  profilExistant = profil;
  surFin = onFini;
  etapes = profil ? ['objectifs', 'dispo'] : ['profil', 'niveau', 'objectifs', 'dispo'];
  i = 0;
  montrer('onboarding');
  afficher();
}

function afficher() {
  document.querySelectorAll('.etape').forEach(e => e.hidden = e.dataset.etape !== etapes[i]);
  $('btn-retour').hidden = i === 0;
  $('btn-suivant').textContent = i === etapes.length - 1 ? 'Terminer' : 'Suivant';
  $('onb-msg').textContent = '';
  if (etapes[i] === 'dispo') majIndicateur();
}

function valider(etape) {
  if (etape === 'profil') {
    etat.prenom = $('prenom').value.trim();
    etat.age = parseInt($('age').value);
    if (!etat.prenom) return 'Indique ton prénom.';
    if (!(etat.age >= 10 && etat.age <= 100)) return 'Indique un âge valide.';
  }
  if (etape === 'niveau' && !etat.niveau) return 'Choisis un niveau.';
  if (etape === 'test') {
    const squats = parseInt($('t-squats').value), pompes = parseInt($('t-pompes').value), gainage_s = parseInt($('t-gainage').value);
    if ([squats, pompes, gainage_s].some(isNaN)) return 'Remplis les 3 résultats.';
    etat.test = { squats, pompes, gainage_s };
    etat.niveau = niveauDepuisTest(etat.test);
  }
  if (etape === 'objectifs' && !etat.objectifs.length) return 'Choisis au moins un objectif.';
  return null;
}

function niveauDepuisTest({ squats, pompes, gainage_s }) {
  const pts = (squats >= 30 ? 2 : squats >= 15 ? 1 : 0)
            + (pompes >= 15 ? 2 : pompes >= 5 ? 1 : 0)
            + (gainage_s >= 60 ? 2 : gainage_s >= 30 ? 1 : 0);
  return pts >= 5 ? 'regulier' : pts >= 2 ? 'un_peu_sportif' : 'debutant';
}

async function terminer() {
  $('btn-suivant').disabled = true;
  let err;

  if (!profilExistant) {
    ({ error: err } = await sb.from('profils').insert({ id: uid, prenom: etat.prenom, age: etat.age, niveau: etat.niveau }));
    if (!err && etat.test) ({ error: err } = await sb.from('mini_tests').insert({ user_id: uid, ...etat.test }));
  }
  if (!err) {
    ({ error: err } = await sb.from('semaines').upsert(
      { user_id: uid, debut: lundi(), objectifs: etat.objectifs, nb_seances: etat.nb, duree_min: etat.duree },
      { onConflict: 'user_id,debut' }
    ));
  }

  $('btn-suivant').disabled = false;
  if (err) { $('onb-msg').textContent = 'Erreur : ' + err.message; return; }
  surFin();
}

function majIndicateur() {
  const ev = evaluer(etat.objectifs, etat.nb, etat.duree);
  const ind = $('indicateur');
  ind.className = 'indicateur ' + (ev?.statut ?? '');
  ind.textContent = ev ? `${ev.icone} ${ev.texte}` : '';
}

// --- Événements ---

$('btn-suivant').onclick = () => {
  const erreur = valider(etapes[i]);
  if (erreur) { $('onb-msg').textContent = erreur; return; }

  // Niveau inconnu → on insère le mini-test juste après
  if (etapes[i] === 'niveau') {
    const aTest = etapes.includes('test');
    if (etat.niveau === 'inconnu' && !aTest) etapes.splice(i + 1, 0, 'test');
    if (etat.niveau !== 'inconnu' && aTest) { etapes.splice(etapes.indexOf('test'), 1); etat.test = null; }
  }

  if (i === etapes.length - 1) terminer();
  else { i++; afficher(); }
};

$('btn-retour').onclick = () => { if (i > 0) { i--; afficher(); } };

document.querySelectorAll('[data-niveau]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-niveau]').forEach(x => x.classList.remove('actif'));
  b.classList.add('actif');
  etat.niveau = b.dataset.niveau;
});

// Liste des objectifs (3 max)
for (const [cle, o] of Object.entries(OBJECTIFS)) {
  const b = document.createElement('button');
  b.className = 'chip';
  b.textContent = o.label;
  b.onclick = () => {
    if (etat.objectifs.includes(cle)) etat.objectifs = etat.objectifs.filter(x => x !== cle);
    else if (etat.objectifs.length < 3) etat.objectifs.push(cle);
    b.classList.toggle('actif', etat.objectifs.includes(cle));
    $('compteur-obj').textContent = `${etat.objectifs.length}/3`;
  };
  $('liste-obj').append(b);
}

$('nb').oninput = e => { etat.nb = +e.target.value; $('nb-val').textContent = etat.nb; majIndicateur(); };

document.querySelectorAll('#durees [data-duree]').forEach(b => b.onclick = () => {
  document.querySelectorAll('#durees [data-duree]').forEach(x => x.classList.remove('actif'));
  b.classList.add('actif');
  etat.duree = +b.dataset.duree;
  majIndicateur();
});

// Chrono squats : compte à rebours de 60 s
$('btn-chrono-squats').onclick = e => {
  const b = e.target;
  let reste = 60;
  b.disabled = true;
  const t = setInterval(() => {
    b.textContent = `${--reste} s`;
    if (reste <= 0) { clearInterval(t); b.textContent = 'Terminé ! Relancer'; b.disabled = false; navigator.vibrate?.(300); }
  }, 1000);
};

// Chrono gainage : chronomètre start/stop qui remplit le champ
let debutGainage = null, tGainage = null;
$('btn-chrono-gainage').onclick = e => {
  const b = e.target;
  if (!debutGainage) {
    debutGainage = Date.now();
    tGainage = setInterval(() => b.textContent = `Stop (${Math.floor((Date.now() - debutGainage) / 1000)} s)`, 250);
  } else {
    clearInterval(tGainage);
    $('t-gainage').value = Math.floor((Date.now() - debutGainage) / 1000);
    debutGainage = null;
    b.textContent = 'Recommencer';
  }
};
