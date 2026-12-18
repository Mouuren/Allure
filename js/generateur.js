import { FAMILLES, ECHAUFFEMENT, ETIREMENTS, CONSEILS, COTES, faisable } from './exercices.js';

const NIVEAU_IDX = { debutant: 0, un_peu_sportif: 1, regulier: 2 };
const REPOS = { debutant: 40, un_peu_sportif: 30, regulier: 20 };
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

// Une étape, ou trois si l'exercice se fait d'un côté puis de l'autre (5 s pour changer de côté)
export function etapesCotes(nom, secondes, extra = {}, parCote = Math.round(secondes / 2)) {
  const c = COTES[nom];
  if (!c) return [{ ...extra, nom, mode: 'temps', valeur: secondes }];
  return [
    { ...extra, nom: `${nom} · ${c[0]}`, base: nom, mode: 'temps', valeur: parCote },
    { phase: 'repos', nom: 'Change de côté', base: nom, mode: 'temps', valeur: 5 },
    { ...extra, nom: `${nom} · ${c[1]}`, base: nom, mode: 'temps', valeur: parCote },
  ];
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

  // 2. Un exercice par groupe, en favorisant le matériel choisi.
  //    Circuit B : mêmes groupes, autres exercices si possible (alternance A, B, A, B…)
  const construire = interdits => {
    const liste = [], pris = new Set();
    for (const g of groupes) {
      const tous = Object.keys(FAMILLES)
        .filter(f => FAMILLES[f].groupe === g && !pris.has(f))
        .map(f => ({ f, i: choisirVariante(f, progression[f]?.variante ?? base, materiel) }))
        .filter(x => x.i >= 0);
      let candidats = tous.filter(x => !interdits.has(x.f));
      if (!candidats.length) candidats = tous;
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
      liste.push({ famille: f, variante: i, nom: v.nom, mode: v.mode, valeur, conseil: v.conseil, muscles: FAMILLES[f].muscles, poids: kg });
    }
    return liste;
  };
  const circuitA = construire(new Set());
  const circuitB = construire(new Set(circuitA.map(e => e.famille)));
  const exos = circuitA;

  // 3. Nombre de tours pour remplir la durée
  const tTour = exos.reduce((s, e) => s + dureeEtape(e) + repos, 0);
  const tours = Math.max(1, Math.min(6, Math.floor((duree * 60 - tEchauf - tRetour + 60) / (tTour + 60))));
  const alterne = tours >= 2 && circuitB.some(e => !circuitA.some(x => x.famille === e.famille));

  // 4. Étapes : échauffement → tours (exercice / repos) → retour au calme
  const etapes = [];
  const bloc = (liste, secondes, phase) => {
    let t = 0, k = 0;
    while (t < secondes - 30) {
      const nom = liste[k++ % liste.length];
      const et = etapesCotes(nom, 30, { phase }, 20);
      etapes.push(...et);
      t += et.reduce((a, x) => a + x.valeur, 0);
    }
  };

  bloc(melanger(ECHAUFFEMENT), tEchauf, 'echauffement');
  for (let t = 1; t <= tours; t++) {
    const circuit = alterne && t % 2 === 0 ? circuitB : circuitA;
    circuit.forEach((e, k) => {
      etapes.push({ ...e, phase: 'travail', tour: t });
      const dernier = k === circuit.length - 1;
      if (!(dernier && t === tours)) etapes.push({ phase: 'repos', nom: 'Repos', mode: 'temps', valeur: dernier ? repos + 10 : repos });
    });
  }
  const etirements = melanger(ETIREMENTS);
  if (materiel.includes('rouleau')) etirements.unshift('Rouleau de massage sur les cuisses');
  bloc(etirements, tRetour, 'retour');

  return {
    type, duree, etapes, exos: alterne ? [...circuitA, ...circuitB.map(e => ({ ...e, circuit: 'B' }))] : circuitA, alterne, tours, tEchauf, tRetour, travailCardio, conseils,
    astuces: conseils ? melanger(CONSEILS[type]).slice(0, 2) : [],
  };
}
