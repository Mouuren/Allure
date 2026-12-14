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

import { bilanEnAvant, calculerBilan } from './bilan.js';

const NOMS = { renfo: 'Renfo', cardio: 'Cardio', course: 'Course', salle: 'Salle' };
const TITRES = { renfo: 'Renforcement', cardio: 'Cardio à la maison', course: 'Course', salle: 'Salle de sport' };
const JOURS7 = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const STATUT = { ok: 'Atteint', juste: 'En bonne voie', retard: 'À rattraper' };

export function afficherAccueil() {
  if (grandEcran()) return aller('tableau');     // sur PC, l'accueil est le tableau de bord
  const { profil, semaine, seances } = etat;
  montrer('accueil');
  const auj = new Date();

  $('salut').textContent = `Salut ${profil.prenom}.`;
  const n = serie(seances);
  $('serie').innerHTML = `<b>${n}</b><span>jour${n > 1 ? 's' : ''}<br>d'affilée</span>`;
  $('serie').hidden = n === 0;

  const lun = new Date(lundi() + 'T00:00').getTime();
  const faites = seances.filter(s => new Date(s.fait_le).getTime() >= lun).length;
  const reste = Math.max(0, semaine.nb_seances - faites);
  $('acc-sous').textContent = `${JOURS_LONGS[auj.getDay()][0].toUpperCase() + JOURS_LONGS[auj.getDay()].slice(1)} ${auj.getDate()} ${MOIS[auj.getMonth()]}. ` +
    (reste ? `${reste} séance${reste > 1 ? 's' : ''} à faire cette semaine.` : 'Objectif de la semaine atteint.');

  // Bande de la semaine : séances faites, aujourd'hui, jours à venir
  const bilan = calculerBilan(etat, lun);
  const idxAuj = (auj.getDay() + 6) % 7;
  $('acc-bande').innerHTML = bilan.jours.map((j, i) => {
    const fait = j.seances.length > 0;
    const rond = fait ? `<span class="rond fait">${COCHE}</span>`
      : i === idxAuj ? '<span class="rond ici">ici</span>' : '<span class="rond vide"></span>';
    return `<div class="jour">${JOURS7[i]}${rond}<small>${fait ? NOMS[j.seances[0].type] ?? '' : ''}</small></div>`;
  }).join('');
  $('compteur-seances').textContent = `${faites} séance${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''} sur ${semaine.nb_seances} prévue${semaine.nb_seances > 1 ? 's' : ''}.`;

  const prochain = seances[0]?.type === 'renfo' ? 'cardio' : 'renfo';
  $('prop-titre').textContent = `${TITRES[prochain]}, ${semaine.duree_min} min`;
  $('prop-seance').textContent = faites >= semaine.nb_seances ? 'Objectif atteint : une séance bonus ?' : '';

  // Objectifs : une barre par objectif, avec son état en toutes lettres
  const ev = evaluer(semaine.objectifs, semaine.nb_seances, semaine.duree_min);
  $('obj-semaine').innerHTML = bilan.objectifs.map(o => o.pct === null
    ? `<li><div class="objs-ligne"><span>${o.label}</span><em>Non mesuré</em></div></li>`
    : `<li><div class="objs-ligne"><span>${o.label}</span><b>${o.pct} %</b></div>
       <div class="barre-prog" role="meter" aria-valuenow="${o.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${o.label}"><i style="width:${o.pct}%"></i></div>
       <small>${STATUT[o.statut]}</small></li>`).join('');
  $('obj-conseil').textContent = ev.statut === 'ok' ? '' : ev.texte;

  const jour = Math.floor(Date.now() / J);
  const faiteAujourdhui = seances.some(s => jourLocal(s.fait_le) === jourLocal(Date.now()));
  $('citation').textContent = `« ${CITATIONS[jour % CITATIONS.length]} »`;
  $('conseil-jour').textContent = faiteAujourdhui
    ? "Séance faite aujourd'hui. Quelques minutes d'étirements ce soir aideront à récupérer."
    : CONSEILS[jour % CONSEILS.length];

  const avant = bilanEnAvant();
  $('carte-bilan').classList.toggle('en-avant', avant);
  $('bilan-sous').textContent = avant ? 'Ton bilan est prêt : voir où tu en es' : 'Séances, objectifs et conseils';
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
$('etir-apres2').onclick = () => lancerRoutine(APRES, 45);
$('etir-repos2').onclick = () => lancerRoutine(ETIREMENTS, 70);

$('btn-demarrer').onclick = () => ouvrirDemarrer();
$('btn-autre').onclick = () => ouvrirDemarrer();
document.querySelectorAll('#accueil [data-page=semaine]').forEach(b => b.onclick = () => aller('semaine'));
document.querySelectorAll('#accueil [data-aller]').forEach(b => b.onclick = () => aller(b.dataset.aller));
