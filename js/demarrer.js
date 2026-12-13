import { sb } from './supabase.js';
import { montrer, $, aller } from './ui.js';
import { etat } from './etat.js';
import { FAMILLES } from './exercices.js';
import { CATALOGUE, ICONES } from './materiel.js';
import { preparerSeance } from './seance.js';
import { afficherAccueil } from './accueil.js';

const TYPES = {
  renfo:  { nom: 'Renforcement', lieu: 'Maison' },
  cardio: { nom: 'Cardio', lieu: 'Maison' },
  course: { nom: 'Course / marche rapide', lieu: 'Extérieur' },
  salle:  { nom: 'Salle de sport', lieu: 'Salle' },
};
const MAISON = ['renfo', 'cardio'];

const lireMontre = () => { try { return localStorage.getItem('allure.montre') !== '0'; } catch { return true; } };
const choix = { type: 'renfo', duree: 30, materiel: new Set(), montre: lireMontre() };  // materiel = ids des lignes de la table "materiel"
let propose = 'renfo', attentePoids = null;

function typePropose() {
  const obj = etat.semaine.objectifs;
  const veutCardio = obj.some(o => ['endurance', 'poids', 'forme', 'stress', 'defi'].includes(o));
  const veutRenfo = obj.some(o => ['muscler', 'forme', 'poids', 'defi', 'souplesse'].includes(o));
  const derniereCourse = etat.seances.find(x => x.type === 'course');
  const recent = derniereCourse && Date.now() - new Date(derniereCourse.fait_le) < 3 * 86400000;
  if (obj.includes('endurance') && !recent && etat.seances[0]?.type !== 'course') return 'course';
  if (!veutCardio) return 'renfo';
  if (!veutRenfo) return 'cardio';
  return etat.seances[0]?.type === 'renfo' ? 'cardio' : 'renfo';
}

export function ouvrirDemarrer() {
  propose = typePropose();
  choix.type = propose;
  choix.duree = etat.semaine.duree_min;
  // Tout le matériel sélectionné par défaut, une seule paire d'haltères / kettlebell
  const vus = new Set();
  choix.materiel = new Set(etat.materiel.filter(m => {
    if (!CATALOGUE[m.type]?.poids) return true;
    if (vus.has(m.type)) return false;
    vus.add(m.type);
    return true;
  }).map(m => m.id));
  $('dem-catalogue-bloc').hidden = true;
  $('dem-poids').hidden = true;
  rendre();
  montrer('demarrer');
}

const tuile = (type, poids, attrs, actif) =>
  `<button class="tuile ${actif ? 'actif' : ''}" ${attrs}>${ICONES[type]}<span>${CATALOGUE[type].nom}${poids ? ` ${poids} kg` : ''}</span></button>`;

function rendre() {
  $('dem-types').innerHTML = Object.entries(TYPES).map(([k, t]) => `
    <button class="carte type ${k === choix.type ? 'actif' : ''}" data-type="${k}" ${t.bientot ? 'disabled' : ''}>
      ${k === propose ? '<em>Proposé</em>' : ''}
      <strong>${t.nom}</strong><span>${t.lieu}${t.bientot ? ' · bientôt' : ''}</span>
    </button>`).join('');

  $('dem-durees').innerHTML = [15, 30, 45, 60]
    .map(d => `<button class="chip ${d === choix.duree ? 'actif' : ''}" data-duree="${d}">${d} min</button>`).join('');

  $('dem-bloc-mat').hidden = !MAISON.includes(choix.type);
  $('dem-bloc-montre').hidden = choix.type !== 'course';
  document.querySelectorAll('[data-montre]').forEach(b => b.classList.toggle('actif', (b.dataset.montre === '1') === choix.montre));
  const derniere = etat.seances.find(x => x.type === 'course' && x.duree_reelle_min);
  $('dem-course-aide').textContent = (choix.montre
    ? 'Tu lances le chrono ici ; à la fin, tu saisis distance, allure et BPM affichés par ta montre.'
    : 'Tu lances le chrono ici ; à la fin, tu indiques la distance si tu la connais.')
    + (derniere ? ` Dernière sortie : ${Math.round(derniere.duree_reelle_min)} min, conseillé cette fois : environ ${Math.round(derniere.duree_reelle_min * 1.1)} min.` : '');
  $('dem-mat').innerHTML =
    etat.materiel.map(m => tuile(m.type, m.poids_kg, `data-id="${m.id}"`, choix.materiel.has(m.id))).join('') +
    `<button class="tuile ajout" id="dem-ajout"><span class="plus">+</span><span>Ajouter</span></button>`;
  $('dem-catalogue').innerHTML = Object.keys(CATALOGUE).map(k => tuile(k, null, `data-ajout="${k}"`, false)).join('');
}

async function ajouterMateriel(type, poids) {
  const { data, error } = etat.demo
    ? { data: { id: Date.now(), type, poids_kg: poids } }
    : await sb.from('materiel').insert({ user_id: etat.uid, type, poids_kg: poids }).select().single();
  if (error) return alert('Erreur : ' + error.message);
  etat.materiel.push(data);
  if (CATALOGUE[type].poids) etat.materiel.filter(m => m.type === type).forEach(m => choix.materiel.delete(m.id));
  choix.materiel.add(data.id);
  $('dem-catalogue-bloc').hidden = true;
  $('dem-poids').hidden = true;
  $('dem-poids-val').value = '';
  rendre();
}

// Groupes musculaires travaillés dans les dernières 30 h (pour ne pas les solliciter deux jours de suite)
async function groupesRecents() {
  const ids = etat.seances.filter(s => s.type === 'renfo' && Date.now() - new Date(s.fait_le) < 30 * 3600000).map(s => s.id);
  if (!ids.length) return new Set();
  const data = etat.exos.filter(r => ids.includes(r.seance_id) && !r.passe);
  return new Set(data.map(r => FAMILLES[r.exercice.split('.')[0]]?.groupe).filter(Boolean));
}

// --- Événements ---

$('dem-retour').onclick = () => afficherAccueil();
$('dem-minuteur').onclick = () => aller('minuteur');

$('dem-types').onclick = e => {
  const b = e.target.closest('[data-type]');
  if (!b || b.disabled) return;
  choix.type = b.dataset.type;
  rendre();
};

$('dem-durees').onclick = e => {
  const b = e.target.closest('[data-duree]');
  if (!b) return;
  choix.duree = +b.dataset.duree;
  rendre();
};

$('dem-mat').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'dem-ajout') { $('dem-catalogue-bloc').hidden = !$('dem-catalogue-bloc').hidden; return; }

  const id = +b.dataset.id;
  const m = etat.materiel.find(x => x.id === id);
  if (choix.materiel.has(id)) choix.materiel.delete(id);
  else {
    // Une seule paire d'haltères (ou un seul kettlebell) à la fois
    if (CATALOGUE[m.type].poids) etat.materiel.filter(x => x.type === m.type).forEach(x => choix.materiel.delete(x.id));
    choix.materiel.add(id);
  }
  rendre();
};

$('dem-catalogue').onclick = e => {
  const b = e.target.closest('[data-ajout]');
  if (!b) return;
  const type = b.dataset.ajout;
  if (!CATALOGUE[type].poids) return ajouterMateriel(type, null);
  attentePoids = type;
  $('dem-poids-val').placeholder = `Poids ${type === 'halteres' ? "d'un haltère" : 'du kettlebell'} (kg)`;
  $('dem-poids').hidden = false;
  $('dem-poids-val').focus();
};

$('dem-poids-ok').onclick = () => {
  const p = parseFloat($('dem-poids-val').value);
  if (p > 0) ajouterMateriel(attentePoids, p);
};

$('dem-bloc-montre').onclick = e => {
  const b = e.target.closest('[data-montre]');
  if (!b) return;
  choix.montre = b.dataset.montre === '1';
  try { localStorage.setItem('allure.montre', choix.montre ? '1' : '0'); } catch {}
  rendre();
};

$('dem-go').onclick = async () => {
  if (choix.type === 'course') {
    return preparerSeance({
      type: 'course', duree: choix.duree, niveau: etat.profil.niveau, objectifs: etat.semaine.objectifs,
      progression: etat.progression, age: etat.profil.age, montre: choix.montre,
      derniere: etat.seances.find(x => x.type === 'course' && x.distance_km && x.duree_reelle_min),
      conseils: etat.profil.conseils_actifs,
    });
  }
  if (choix.type === 'salle') {
    return preparerSeance({
      type: 'salle', duree: choix.duree, niveau: etat.profil.niveau, objectifs: etat.semaine.objectifs,
      conseils: etat.profil.conseils_actifs && (etat.seances.length < 12 || Math.random() < 0.3),
    });
  }
  const sel = MAISON.includes(choix.type) ? etat.materiel.filter(m => choix.materiel.has(m.id)) : [];
  const conseilsActifs = etat.profil.conseils_actifs;
  preparerSeance({
    type: choix.type,
    duree: choix.duree,
    materiel: sel.map(m => m.type),
    poids: Object.fromEntries(sel.filter(m => m.poids_kg).map(m => [m.type, m.poids_kg])),
    niveau: etat.profil.niveau,
    progression: etat.progression,
    objectifs: etat.semaine.objectifs,
    groupesHier: await groupesRecents(),
    // Conseils systématiques les premières semaines, puis de temps en temps
    conseils: conseilsActifs && (etat.seances.length < 12 || Math.random() < 0.3),
  });
};
