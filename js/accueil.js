import { montrer, $, aller, grandEcran } from './ui.js';
import { calendrier, dessinerDefis } from './dashboard.js';
import { lancerRoutine } from './seance.js';
import { lundi } from './supabase.js';
import { etat } from './etat.js';
import { OBJECTIFS, evaluer } from './objectifs.js';
import { ouvrirDemarrer } from './demarrer.js';
import { ETIREMENTS } from './exercices.js';

const CITATIONS = [
  "Le plus dur, c'est de mettre ses baskets. Le reste suit.",
  "Pas besoin d'être rapide. Il faut juste ne pas s'arrêter.",
  "Une petite séance vaut mieux qu'aucune séance.",
  "Ton corps entend tout ce que ton esprit lui dit.",
  "La régularité bat l'intensité.",
  "Chaque répétition compte, même la plus moche.",
  "Tu ne regretteras jamais une séance faite.",
  "Progresser, c'est faire un peu mieux qu'hier.",
];

const CONSEILS = [
  "Jour de repos ? 10 minutes d'étirements suffisent pour bien récupérer.",
  "Pense à boire régulièrement, surtout les jours de séance.",
  "Le sommeil, c'est là que les muscles se construisent.",
  "Si tu es courbaturé·e, une marche tranquille aide à récupérer.",
];

const J = 86400000;
const jourLocal = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

// Série : jours depuis le début de la chaîne de séances, avec au plus 2 jours de repos d'affilée
function serie(seances) {
  const jours = [...new Set(seances.map(s => jourLocal(s.fait_le)))].sort((a, b) => b - a);
  const auj = jourLocal(Date.now());
  if (!jours.length || Math.round((auj - jours[0]) / J) > 2) return 0;
  let debut = jours[0];
  for (const j of jours.slice(1)) {
    if (Math.round((debut - j) / J) > 3) break;
    debut = j;
  }
  return Math.round((auj - debut) / J) + 1;
}

export function afficherAccueil() {
  if (grandEcran()) return aller('tableau');     // sur PC, l'accueil est le tableau de bord
  const { profil, semaine, seances } = etat;
  montrer('accueil');

  $('salut').textContent = `Salut ${profil.prenom} !`;
  $('serie').textContent = `🔥 ${serie(seances)} j`;

  const lun = new Date(lundi() + 'T00:00').getTime();
  const faites = seances.filter(s => new Date(s.fait_le).getTime() >= lun).length;
  $('compteur-seances').textContent = `${faites}/${semaine.nb_seances} séances`;

  const ev = evaluer(semaine.objectifs, semaine.nb_seances, semaine.duree_min);
  $('obj-semaine').innerHTML = semaine.objectifs.map(o => `<li>${ev.icone} ${OBJECTIFS[o].label}</li>`).join('');
  $('obj-conseil').textContent = ev.statut === 'ok' ? '' : ev.texte;

  const jour = Math.floor(Date.now() / J);
  const faiteAujourdhui = seances.some(s => jourLocal(s.fait_le) === jourLocal(Date.now()));
  $('citation').textContent = `« ${CITATIONS[jour % CITATIONS.length]} »`;
  $('conseil-jour').textContent = faiteAujourdhui
    ? "Séance faite aujourd'hui 💪 Quelques minutes d'étirements ce soir aideront à récupérer."
    : CONSEILS[jour % CONSEILS.length];

  const prochain = seances[0]?.type === 'renfo' ? 'cardio' : 'renfo';
  $('prop-seance').textContent = faites >= semaine.nb_seances
    ? 'Objectif de la semaine atteint : une séance bonus ?'
    : `Séance conseillée : ${prochain === 'cardio' ? 'cardio à la maison' : 'renforcement'} · ${semaine.duree_min} min`;

  calendrier($('acc-cal'));
  dessinerDefis($('acc-defis'));
  $('etir-msg').textContent = faiteAujourdhui
    ? 'Tu viens de t’entraîner : quelques minutes d’étirements aident à récupérer.'
    : 'Une routine douce pour les jours de repos ou pour te détendre.';
  $('etir-apres').classList.toggle('principal', faiteAujourdhui);
  $('etir-repos').classList.toggle('principal', !faiteAujourdhui);
}

const APRES = ['Étirement des quadriceps', 'Étirement des ischio-jambiers', 'Étirement des fessiers', 'Étirement des mollets', "Posture de l'enfant"];
$('etir-apres').onclick = () => lancerRoutine(APRES, 45);
$('etir-repos').onclick = () => lancerRoutine(ETIREMENTS, 70);

$('btn-demarrer').onclick = () => ouvrirDemarrer();
document.querySelectorAll('#accueil [data-page=semaine]').forEach(b => b.onclick = () => aller('semaine'));
document.querySelectorAll('#accueil [data-aller]').forEach(b => b.onclick = () => aller(b.dataset.aller));
