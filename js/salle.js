import { etat } from './etat.js';

// ---------- Bibliothèque des exercices de salle ----------
// poly = exercice polyarticulaire (on le place en premier), iso = isolation.
// depart = charge de départ conseillée pour un niveau débutant (kg), pas = incrément.
// equiv = exercices de remplacement si la machine est prise ou en panne.

export const GROUPES = { jambes: 'Jambes', pecs: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', bras: 'Bras', abdos: 'Abdos' };

const x = (id, nom, groupe, muscles, image, type, depart, pas, equiv, conseil, charge = true) =>
  ({ id, nom, groupe, muscles, image, type, depart, pas, equiv, conseil, charge });

export const EXOS = Object.fromEntries([
  // Jambes
  x('presse', 'Presse à cuisses', 'jambes', 'Cuisses, fessiers', 'Leg_Press', 'poly', 40, 5, ['squat_smith', 'goblet', 'fentes'], 'Dos bien collé au dossier, pieds à largeur de hanches, ne verrouille pas les genoux en poussant.'),
  x('squat_smith', 'Squat à la Smith machine', 'jambes', 'Cuisses, fessiers', 'Smith_Machine_Squat', 'poly', 20, 2.5, ['presse', 'goblet', 'fentes'], 'Pieds légèrement devant la barre, descends en gardant le dos droit et les genoux dans l\'axe des pieds.'),
  x('goblet', 'Goblet squat', 'jambes', 'Cuisses, fessiers', 'Goblet_Squat', 'poly', 8, 2, ['presse', 'squat_smith', 'fentes'], 'Tiens un haltère contre ta poitrine, coudes vers le bas, et descends en gardant le buste droit.'),
  x('fentes', 'Fentes avec haltères', 'jambes', 'Cuisses, fessiers', 'Dumbbell_Lunges', 'poly', 6, 2, ['goblet', 'presse', 'squat_smith'], 'Genou avant au-dessus de la cheville, buste droit. Le poids indiqué est celui de chaque haltère.'),
  x('souleve_roumain', 'Soulevé de terre roumain', 'jambes', 'Ischio-jambiers, fessiers', 'Romanian_Deadlift', 'poly', 20, 2.5, ['curl_ischios', 'curl_assis', 'hip_thrust'], 'Jambes presque tendues, fesses vers l\'arrière, barre qui frôle les cuisses. Dos plat tout du long.'),
  x('hip_thrust', 'Hip thrust', 'jambes', 'Fessiers', 'Barbell_Hip_Thrust', 'poly', 20, 5, ['souleve_roumain', 'curl_ischios', 'presse'], 'Haut du dos sur le banc, pousse avec les talons et serre les fessiers en haut du mouvement.'),
  x('extension_jambes', 'Leg extension', 'jambes', 'Quadriceps', 'Leg_Extensions', 'iso', 15, 2.5, ['presse', 'goblet', 'fentes'], 'Règle le dossier pour que le genou soit dans l\'axe de la machine. Monte vite, redescends lentement.'),
  x('curl_ischios', 'Leg curl allongé', 'jambes', 'Ischio-jambiers', 'Lying_Leg_Curls', 'iso', 15, 2.5, ['curl_assis', 'souleve_roumain', 'hip_thrust'], 'Hanches plaquées contre le banc, ramène les talons vers les fesses sans à-coups.'),
  x('curl_assis', 'Leg curl assis', 'jambes', 'Ischio-jambiers', 'Seated_Leg_Curl', 'iso', 15, 2.5, ['curl_ischios', 'souleve_roumain', 'hip_thrust'], 'Cale bien les cuisses sous le coussin, mouvement lent à la descente.'),
  x('mollets', 'Mollets debout', 'jambes', 'Mollets', 'Standing_Calf_Raises', 'iso', 30, 5, ['mollets_assis', 'presse'], 'Monte sur la pointe des pieds le plus haut possible, marque une pause en haut, descends complètement.'),
  x('mollets_assis', 'Mollets assis', 'jambes', 'Mollets', 'Seated_Calf_Raise', 'iso', 20, 5, ['mollets', 'presse'], 'Amplitude complète : talons bas en bas, bien haut en haut.'),
  // Pectoraux
  x('developpe_machine', 'Développé à la machine', 'pecs', 'Pectoraux, triceps', 'Leverage_Chest_Press', 'poly', 20, 5, ['developpe_halteres', 'developpe_couche', 'pec_deck'], 'Règle le siège pour que les poignées soient à hauteur de poitrine, omoplates serrées contre le dossier.'),
  x('developpe_halteres', 'Développé couché avec haltères', 'pecs', 'Pectoraux, triceps', 'Dumbbell_Bench_Press', 'poly', 8, 2, ['developpe_machine', 'developpe_couche', 'pec_deck'], 'Poignets alignés avec les avant-bras, descends jusqu\'au niveau de la poitrine. Poids de chaque haltère.'),
  x('developpe_couche', 'Développé couché à la barre', 'pecs', 'Pectoraux, triceps', 'Barbell_Bench_Press_-_Medium_Grip', 'poly', 20, 2.5, ['developpe_halteres', 'developpe_machine', 'pec_deck'], 'Pieds au sol, omoplates serrées. Si tu es seule, utilise les sécurités ou demande une aide pour les charges lourdes.'),
  x('pec_deck', 'Pec deck (papillon)', 'pecs', 'Pectoraux', 'Butterfly', 'iso', 15, 2.5, ['developpe_machine', 'developpe_halteres'], 'Bras légèrement fléchis, rapproche les poignées en pensant à serrer les pectoraux.'),
  // Dos
  x('tirage_vertical', 'Tirage vertical', 'dos', 'Grand dorsal, biceps', 'Wide-Grip_Lat_Pulldown', 'poly', 25, 2.5, ['tirage_serre', 'rowing_poulie', 'rowing_haltere'], 'Tire la barre vers le haut de la poitrine en abaissant les épaules, sans te pencher en arrière.'),
  x('tirage_serre', 'Tirage vertical prise serrée', 'dos', 'Grand dorsal, biceps', 'Close-Grip_Front_Lat_Pulldown', 'poly', 25, 2.5, ['tirage_vertical', 'rowing_poulie', 'rowing_haltere'], 'Coudes le long du corps, poitrine sortie, contrôle la remontée.'),
  x('rowing_poulie', 'Rowing assis à la poulie', 'dos', 'Dos, biceps', 'Seated_Cable_Rows', 'poly', 25, 2.5, ['rowing_haltere', 'tirage_vertical', 'rowing_barre'], 'Dos droit, tire les coudes vers l\'arrière en serrant les omoplates, sans balancer le buste.'),
  x('rowing_barre', 'Rowing à la barre', 'dos', 'Dos, biceps', 'Bent_Over_Barbell_Row', 'poly', 20, 2.5, ['rowing_poulie', 'rowing_haltere', 'tirage_vertical'], 'Buste penché, dos plat, tire la barre vers le nombril.'),
  x('rowing_haltere', 'Rowing à un bras', 'dos', 'Dos, biceps', 'One-Arm_Dumbbell_Row', 'poly', 8, 2, ['rowing_poulie', 'tirage_vertical', 'rowing_barre'], 'Une main et un genou sur le banc, tire le coude vers la hanche. Poids de l\'haltère.'),
  // Épaules
  x('developpe_epaules', 'Développé épaules à la machine', 'epaules', 'Épaules, triceps', 'Machine_Shoulder_Military_Press', 'poly', 15, 2.5, ['developpe_epaules_halteres', 'elevations'], 'Dos plaqué, pousse vers le haut sans cambrer, redescends jusqu\'à hauteur d\'oreilles.'),
  x('developpe_epaules_halteres', 'Développé épaules avec haltères', 'epaules', 'Épaules, triceps', 'Dumbbell_Shoulder_Press', 'poly', 6, 2, ['developpe_epaules', 'elevations'], 'Gaine les abdos, pousse au-dessus de la tête sans cambrer. Poids de chaque haltère.'),
  x('elevations', 'Élévations latérales', 'epaules', 'Épaules', 'Side_Lateral_Raise', 'iso', 4, 1, ['developpe_epaules_halteres', 'oiseau'], 'Monte les bras jusqu\'à l\'horizontale, coudes légèrement fléchis, sans élan. Poids de chaque haltère.'),
  x('oiseau', 'Oiseau à la machine', 'epaules', 'Arrière d\'épaules', 'Reverse_Machine_Flyes', 'iso', 10, 2.5, ['face_pull', 'elevations'], 'Ouvre les bras vers l\'arrière en gardant les épaules basses.'),
  x('face_pull', 'Face pull', 'epaules', 'Arrière d\'épaules, haut du dos', 'Face_Pull', 'iso', 10, 2.5, ['oiseau', 'elevations'], 'Tire la corde vers le visage en écartant les coudes. Charge légère, mouvement propre.'),
  // Bras
  x('curl_machine', 'Curl biceps à la machine', 'bras', 'Biceps', 'Machine_Bicep_Curl', 'iso', 10, 2.5, ['curl_marteau'], 'Coudes calés sur le coussin, descends lentement sans tendre complètement.'),
  x('curl_marteau', 'Curl marteau', 'bras', 'Biceps, avant-bras', 'Hammer_Curls', 'iso', 6, 2, ['curl_machine'], 'Paumes face à face, coudes collés au corps. Poids de chaque haltère.'),
  x('triceps_poulie', 'Extension triceps à la poulie', 'bras', 'Triceps', 'Triceps_Pushdown', 'iso', 15, 2.5, ['triceps_machine'], 'Coudes collés au corps, tends complètement les bras en bas, remonte sans les décoller.'),
  x('triceps_machine', 'Extension triceps à la machine', 'bras', 'Triceps', 'Machine_Triceps_Extension', 'iso', 15, 2.5, ['triceps_poulie'], 'Règle le siège pour que les coudes soient alignés avec l\'axe de la machine.'),
  // Abdos
  x('crunch_machine', 'Crunch à la machine', 'abdos', 'Abdominaux', 'Ab_Crunch_Machine', 'iso', 15, 2.5, ['crunch_poulie', 'releve_jambes', 'crunch'], 'Enroule le buste en expirant, sans tirer avec les bras.'),
  x('crunch_poulie', 'Crunch à la poulie', 'abdos', 'Abdominaux', 'Cable_Crunch', 'iso', 20, 2.5, ['crunch_machine', 'releve_jambes', 'crunch'], 'À genoux, arrondis le dos en rapprochant les coudes des genoux. Les hanches ne bougent pas.'),
  x('releve_jambes', 'Relevé de jambes suspendu', 'abdos', 'Abdominaux, hanches', 'Hanging_Leg_Raise', 'iso', 0, 0, ['crunch', 'crunch_machine'], 'Suspendue à la barre, monte les genoux sans balancer le corps. Sans charge.', false),
  x('crunch', 'Crunch au sol', 'abdos', 'Abdominaux', 'Crunches', 'iso', 0, 0, ['releve_jambes', 'crunch_machine'], 'Lombaires au sol, décolle seulement les épaules en expirant. Sans charge.', false),
].map(e => [e.id, e]));

export const nomSalle = cle => EXOS[cle.replace(/^salle\./, '')]?.nom;

// Étirements proposés selon les groupes travaillés (noms présents dans la liste d'images)
const ETIR = {
  jambes: ['Étirement des quadriceps', 'Étirement des ischio-jambiers', 'Étirement des mollets'],
  pecs: ['Étirement des pectoraux contre un mur'],
  dos: ["Posture de l'enfant"],
  epaules: ['Étirement des épaules'],
  bras: ['Étirement des triceps'],
  abdos: ["Posture de l'enfant"],
};

const CONSEILS = [
  "Commence par une série légère avant de charger : le corps se prépare, les articulations aussi.",
  "Règle toujours la machine (siège, dossier, poignées) avant de commencer. Si tu hésites, demande à un coach, c'est son rôle.",
  "La charge idéale : les 2 dernières répétitions sont dures, mais ta technique reste propre.",
  "Expire pendant l'effort, inspire en revenant. Ne bloque pas ta respiration.",
  "Monte vite, redescends lentement (2 à 3 secondes) : c'est à la descente qu'on progresse le plus.",
];

const melanger = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const arrondi = n => Math.round(n * 2) / 2;
export const kg = n => String(arrondi(n)).replace('.', ',');

// ---------- Historique des charges ----------

function historique(id) {
  const parId = Object.fromEntries(etat.seances.map(s => [s.id, s]));
  return etat.exos
    .filter(e => e.exercice === `salle.${id}` && !e.passe && e.poids_kg != null && parId[e.seance_id])
    .map(e => ({ poids: Number(e.poids_kg), ressenti: parId[e.seance_id].ressenti, t: new Date(parId[e.seance_id].fait_le).getTime() }))
    .sort((a, b) => b.t - a.t);
}

// Charge conseillée pour un exercice : { poids, tag, msg, derniere }
export function chargePour(ex) {
  if (!ex.charge) return { poids: 0, tag: '', msg: '' };
  const h = historique(ex.id);
  const memo = (etat.charges ?? []).find(c => c.exercice === `salle.${ex.id}`);
  const [d, avant] = h;
  const pas = ex.pas;

  if (!d && memo) {
    const p = Number(memo.poids_kg);
    return { poids: p, tag: 'même charge', msg: `Dernière charge enregistrée : ${kg(p)} kg.`, derniere: p };
  }
  if (!d) {
    const mult = { debutant: 1, un_peu_sportif: 1.25, regulier: 1.5 }[etat.profil?.niveau] ?? 1;
    const p = Math.max(pas, Math.round(ex.depart * mult / pas) * pas);
    return { poids: p, tag: 'première fois', msg: `Première fois : on part sur ${kg(p)} kg. Ajuste avec + / − pour garder une technique propre.`, derniere: null };
  }
  if (d.ressenti === 'facile') {
    const p = d.poids + pas;
    return { poids: p, tag: `+${kg(pas)} kg`, msg: `Dernière fois ${kg(d.poids)} kg, c'était facile : on essaie ${kg(p)} kg ?`, derniere: d.poids };
  }
  if (d.ressenti === 'dur') {
    // Si la dernière séance avait monté la charge et que ça n'a pas passé, on revient au poids d'avant
    if (avant && avant.poids < d.poids) return { poids: avant.poids, tag: `retour à ${kg(avant.poids)} kg`, msg: `${kg(d.poids)} kg était trop lourd : on revient à ${kg(avant.poids)} kg.`, derniere: d.poids };
    if (avant && avant.poids === d.poids && avant.ressenti === 'dur') {
      const p = Math.max(pas, d.poids - pas);
      return { poids: p, tag: `−${kg(pas)} kg`, msg: `Deux séances difficiles à ${kg(d.poids)} kg : on allège à ${kg(p)} kg.`, derniere: d.poids };
    }
    return { poids: d.poids, tag: 'même charge', msg: `Dernière fois ${kg(d.poids)} kg, c'était dur : on garde la même charge.`, derniere: d.poids };
  }
  // ressenti correct : deux séances correctes de suite à la même charge → on essaie plus lourd
  if (avant && avant.poids === d.poids && avant.ressenti === 'correct') {
    const p = d.poids + pas;
    return { poids: p, tag: `+${kg(pas)} kg`, msg: `Deux séances correctes à ${kg(d.poids)} kg : on essaie ${kg(p)} kg ?`, derniere: d.poids };
  }
  return { poids: d.poids, tag: 'même charge', msg: `Dernière fois ${kg(d.poids)} kg : on garde cette charge.`, derniere: d.poids };
}

// Groupes travaillés à la salle dans les 30 dernières heures
function groupesRecents() {
  const ids = new Set(etat.seances.filter(s => s.type === 'salle' && Date.now() - new Date(s.fait_le) < 30 * 3600000).map(s => s.id));
  return new Set(etat.exos.filter(e => ids.has(e.seance_id) && !e.passe).map(e => EXOS[e.exercice.replace('salle.', '')]?.groupe).filter(Boolean));
}

// Dernière date à laquelle chaque groupe a été travaillé (0 = jamais)
function dernierParGroupe() {
  const parId = Object.fromEntries(etat.seances.map(s => [s.id, s]));
  const r = Object.fromEntries(Object.keys(GROUPES).map(g => [g, 0]));
  for (const e of etat.exos) {
    const g = EXOS[e.exercice.replace('salle.', '')]?.groupe;
    const s = parId[e.seance_id];
    if (g && s && e.exercice.startsWith('salle.') && !e.passe) r[g] = Math.max(r[g], new Date(s.fait_le).getTime());
  }
  return r;
}

// Un exercice de remplacement : d'abord ceux de la liste d'équivalents, puis le même groupe
export function equivalent(id, dejaPris, indispos) {
  const ex = EXOS[id];
  const libre = i => EXOS[i] && !dejaPris.has(i) && !indispos.has(i);
  const direct = ex.equiv.find(libre);
  if (direct) return EXOS[direct];
  return Object.values(EXOS).find(e => e.groupe === ex.groupe && libre(e.id)) ?? null;
}

// Données d'une étape de série pour un exercice
export function etapeSerie(ex, k, series, reps, c) {
  return {
    phase: 'travail', salle: true, exoId: ex.id, famille: `salle.${ex.id}`, nom: ex.nom, image: ex.image, mode: 'reps', valeur: reps,
    poids: c.poids, charge: ex.charge, pas: ex.pas, conseil: ex.conseil, suggere: c.msg, libelle: `Série ${k}/${series} · ${GROUPES[ex.groupe]}`, serie: k,
  };
}

// ---------- Génération d'une séance ----------

export function genererSalle({ duree, objectifs, conseils }) {
  const muscler = objectifs.includes('muscler');
  const leger = !muscler && objectifs.some(o => ['endurance', 'poids'].includes(o));
  const reps = muscler ? 10 : leger ? 15 : 12;
  const repos = muscler ? 75 : leger ? 45 : 60;
  const series = duree <= 15 ? 2 : 3;
  const cardio = duree <= 15 ? 120 : 240;
  let tRetour = duree <= 15 ? 120 : 180;
  if (objectifs.some(o => o === 'souplesse' || o === 'stress')) tRetour += 60;
  const tEchauf = cardio + 60;

  // Temps d'un exercice : séries de ~40 s, repos entre les séries, 45 s pour changer de machine
  const tExo = series * 40 + (series - 1) * repos + 45;
  const n = Math.max(2, Math.min(8, Math.floor((duree * 60 - tEchauf - tRetour) / tExo)));

  // Groupes : ceux travaillés le moins récemment d'abord, en évitant ceux d'hier
  const dernier = dernierParGroupe();
  const hier = groupesRecents();
  let ordre = Object.keys(GROUPES).sort((a, b) => dernier[a] - dernier[b] || Math.random() - .5);
  const reposes = ordre.filter(g => !hier.has(g));
  if (reposes.length >= 2) ordre = reposes;

  const choisis = [];
  const pris = new Set();
  for (let tour = 0; choisis.length < n && tour < 4; tour++) {
    for (const g of ordre) {
      if (choisis.length >= n) break;
      const candidats = melanger(Object.values(EXOS).filter(e => e.groupe === g && !pris.has(e.id)));
      // 1er exercice du groupe : de préférence polyarticulaire ; ensuite isolation
      const e = (tour === 0 ? candidats.find(c => c.type === 'poly') : candidats.find(c => c.type === 'iso')) ?? candidats[0];
      if (e) { choisis.push(e); pris.add(e.id); }
    }
  }
  choisis.sort((a, b) => (a.type === 'poly' ? 0 : 1) - (b.type === 'poly' ? 0 : 1));

  const etapes = [
    { phase: 'echauffement', nom: 'Cardio léger (tapis, vélo ou rameur)', mode: 'temps', valeur: cardio, conseil: 'Allure facile : tu dois pouvoir parler sans t\'essouffler.' },
    { phase: 'echauffement', nom: 'Rotations des épaules', mode: 'temps', valeur: 30 },
    { phase: 'echauffement', nom: 'Cercles de hanches', mode: 'temps', valeur: 30 },
  ];
  const exos = choisis.map((ex, j) => {
    const c = chargePour(ex);
    for (let k = 1; k <= series; k++) {
      etapes.push(etapeSerie(ex, k, series, ex.charge ? reps : Math.min(reps, 12), c));
      if (k < series) etapes.push({ phase: 'repos', nom: 'Repos', mode: 'temps', valeur: repos });
    }
    if (j < choisis.length - 1) etapes.push({ phase: 'repos', nom: 'Change de machine', mode: 'temps', valeur: 45 });
    return { ...ex, series, reps, poids: c.poids, tag: c.tag, msg: c.msg };
  });

  const groupes = [...new Set(choisis.map(e => e.groupe))];
  const etirs = [...new Set(groupes.flatMap(g => ETIR[g]))];
  for (const nom of melanger(etirs).slice(0, Math.max(2, Math.round(tRetour / 60)))) etapes.push({ phase: 'retour', nom, mode: 'temps', valeur: 60 });

  return {
    type: 'salle', duree, etapes, exos, series, reps, repos, tEchauf, tRetour, tours: series, conseils,
    ids: new Set(choisis.map(e => e.id)), indispos: new Set(),
    astuces: conseils ? melanger(CONSEILS).slice(0, 2) : [],
  };
}
