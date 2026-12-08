import { FAMILLES, ECHAUFFEMENT, ETIREMENTS, CONSEILS, faisable } from './exercices.js';

const NIVEAU_IDX = { debutant: 0, un_peu_sportif: 1, regulier: 2 };
const REPOS = { debutant: 45, un_peu_sportif: 35, regulier: 25 };
const TRAVAIL_CARDIO = { debutant: 30, un_peu_sportif: 35, regulier: 40 };
const NB_EXOS = { renfo: { 15: 4, 30: 5, 45: 6, 60: 7 }, cardio: { 15: 4, 30: 5, 45: 6, 60: 6 } };
const ORDRE = ['jambes', 'haut', 'abdos', 'dos', 'jambes', 'haut', 'abdos'];

const melanger = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const dureeEtape = e => e.mode === 'temps' ? e.valeur : e.valeur * 3; // ~3 s par répétition

// Variante faisable la plus proche de idx : on descend d'abord, sinon on monte
export function choisirVariante(famille, idx, materiel) {
  const v = FAMILLES[famille].variantes;
  idx = Math.min(idx, v.length - 1);
  for (let i = idx; i >= 0; i--) if (faisable(v[i], materiel)) return i;
  for (let i = idx + 1; i < v.length; i++) if (faisable(v[i], materiel)) return i;
  return -1;
}

export function genererSeance({ type, duree, materiel, poids, niveau, progression, objectifs, groupesHier, conseils }) {
  const tEchauf = duree <= 15 ? 180 : 300;
  let tRetour = duree <= 15 ? 120 : 240;
  if (objectifs.some(o => o === 'souplesse' || o === 'stress')) tRetour += 120;

  const base = NIVEAU_IDX[niveau] ?? 0;
  const travailCardio = Math.min(60, Math.max(20, progression.cardio_intervalle?.reps_cible ?? TRAVAIL_CARDIO[niveau] ?? 30));
  const repos = type === 'cardio' ? Math.max(10, 60 - travailCardio) : REPOS[niveau] ?? 35;
  const nb = NB_EXOS[type][duree];

  // 1. Groupes musculaires (ceux travaillés hier passent en dernier)
  let groupes;
  if (type === 'cardio') groupes = Array(nb).fill('cardio');
  else {
    groupes = [...ORDRE.filter(g => !groupesHier.has(g)), ...ORDRE.filter(g => groupesHier.has(g))].slice(0, nb);
    if (duree >= 30 && objectifs.some(o => ['poids', 'endurance', 'forme'].includes(o))) groupes[groupes.length - 1] = 'cardio';
  }

  // 2. Un exercice par groupe, en favorisant le matériel choisi
  const exos = [], pris = new Set();
  for (const g of groupes) {
    const candidats = Object.keys(FAMILLES)
      .filter(f => FAMILLES[f].groupe === g && !pris.has(f))
      .map(f => ({ f, i: choisirVariante(f, progression[f]?.variante ?? base, materiel) }))
      .filter(x => x.i >= 0);
    if (!candidats.length) continue;

    const tirage = candidats.flatMap(x => FAMILLES[x.f].variantes[x.i].mat ? [x, x, x] : [x]);
    const { f, i } = tirage[Math.floor(Math.random() * tirage.length)];
    pris.add(f);

    const v = FAMILLES[f].variantes[i];
    const prog = progression[f];
    let valeur;
    if (g === 'cardio') valeur = travailCardio;
    else if (!prog) valeur = v.min;
    else if (prog.variante > i) valeur = v.max;      // variante plus dure impossible sans matériel : on reste au max
    else if (prog.variante < i) valeur = v.min;
    else valeur = Math.max(v.min, Math.min(v.max, prog.reps_cible));

    // Si plusieurs matériels conviennent (haltères 2 kg / kettlebell 8 kg), on prend le plus lourd
    const kg = v.mat ? Math.max(0, ...v.mat.filter(m => materiel.includes(m)).map(m => poids[m] ?? 0)) || null : null;
    exos.push({ famille: f, variante: i, nom: v.nom, mode: v.mode, valeur, conseil: v.conseil, muscles: FAMILLES[f].muscles, poids: kg });
  }

  // 3. Nombre de tours pour remplir la durée
  const tTour = exos.reduce((s, e) => s + dureeEtape(e) + repos, 0);
  const tours = Math.max(1, Math.min(6, Math.floor((duree * 60 - tEchauf - tRetour + 60) / (tTour + 60))));

  // 4. Étapes : échauffement → tours (exercice / repos) → retour au calme
  const etapes = [];
  const bloc = (liste, secondes, phase) => {
    for (let k = 0; k < secondes / 30; k++) etapes.push({ phase, nom: liste[k % liste.length], mode: 'temps', valeur: 30 });
  };

  bloc(melanger(ECHAUFFEMENT), tEchauf, 'echauffement');
  for (let t = 1; t <= tours; t++) {
    exos.forEach((e, k) => {
      etapes.push({ ...e, phase: 'travail', tour: t });
      const dernier = k === exos.length - 1;
      if (!(dernier && t === tours)) etapes.push({ phase: 'repos', nom: 'Repos', mode: 'temps', valeur: dernier ? 60 : repos });
    });
  }
  const etirements = melanger(ETIREMENTS);
  if (materiel.includes('rouleau')) etirements.unshift('Rouleau de massage sur les cuisses');
  bloc(etirements, tRetour, 'retour');

  return {
    type, duree, etapes, exos, tours, tEchauf, tRetour, travailCardio, conseils,
    astuces: conseils ? melanger(CONSEILS[type]).slice(0, 2) : [],
  };
}
