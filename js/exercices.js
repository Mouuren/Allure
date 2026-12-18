// Bibliothèque d'exercices. Chaque famille est une échelle de variantes, de la plus facile à la plus dure.
// mode : 'reps' (min–max répétitions) ou 'temps' (min–max secondes)
// mat : matériel requis (un seul des types listés suffit) ; absent = poids du corps

const c = (nom, conseil, mat) => ({ nom, conseil, mode: 'temps', min: 20, max: 60, ...(mat && { mat }) });

export const FAMILLES = {
  // ----- Haut du corps -----
  pompes: { groupe: 'haut', muscles: 'Pectoraux, triceps', variantes: [
    { nom: 'Pompes contre un mur', mode: 'reps', min: 8, max: 15, conseil: 'Corps gainé et bien droit, des talons à la tête.' },
    { nom: 'Pompes sur les genoux', mode: 'reps', min: 6, max: 15, conseil: 'Mains un peu plus larges que les épaules, coudes à 45°.' },
    { nom: 'Pompes', mode: 'reps', min: 5, max: 15, conseil: 'Serre les abdos : les hanches ne doivent pas tomber.' },
    { nom: 'Pompes pieds surélevés', mode: 'reps', min: 5, max: 15, conseil: 'Pieds sur une chaise ou un step, dos bien droit.' },
  ]},
  dips: { groupe: 'haut', muscles: 'Triceps, épaules', variantes: [
    { nom: 'Dips sur chaise, jambes pliées', mode: 'reps', min: 6, max: 15, conseil: "Chaise calée contre un mur, coudes qui partent vers l'arrière." },
    { nom: 'Dips sur chaise, jambes tendues', mode: 'reps', min: 6, max: 15, conseil: 'Garde le dos proche de la chaise.' },
    { nom: 'Dips pieds surélevés', mode: 'reps', min: 6, max: 15, conseil: 'Pieds sur une deuxième chaise, descente lente.' },
  ]},
  epaules: { groupe: 'haut', muscles: 'Épaules', variantes: [
    { nom: 'Développé épaules', mat: ['halteres'], mode: 'reps', min: 8, max: 15, conseil: 'Pousse au-dessus de la tête sans cambrer le dos.' },
    { nom: 'Élévations latérales', mat: ['halteres'], mode: 'reps', min: 10, max: 15, conseil: "Bras presque tendus, monte jusqu'à hauteur d'épaules." },
    { nom: 'Développé épaules tempo lent', mat: ['halteres'], mode: 'reps', min: 8, max: 12, conseil: '3 secondes pour redescendre.' },
  ]},

  // ----- Dos et bras -----
  superman: { groupe: 'dos', muscles: 'Lombaires, dos', variantes: [
    { nom: 'Superman bras le long du corps', mode: 'reps', min: 8, max: 15, conseil: 'Sur le ventre, décolle le buste doucement, regard vers le sol.' },
    { nom: 'Superman bras tendus', mode: 'reps', min: 8, max: 15, conseil: 'Décolle bras et jambes ensemble, tiens 1 seconde en haut.' },
    { nom: 'Nage au sol', mode: 'temps', min: 20, max: 45, conseil: 'Bras et jambes décollés, battements alternés.' },
  ]},
  rowing: { groupe: 'dos', muscles: 'Dos, biceps', variantes: [
    { nom: 'Rowing élastique', mat: ['elastiques'], mode: 'reps', min: 10, max: 15, conseil: "Tire les coudes vers l'arrière en serrant les omoplates." },
    { nom: 'Rowing haltères buste penché', mat: ['halteres'], mode: 'reps', min: 10, max: 15, conseil: 'Dos plat, buste penché à 45°, tire vers le nombril.' },
    { nom: 'Rowing un bras', mat: ['halteres'], mode: 'reps', min: 10, max: 15, conseil: 'Main et genou en appui sur une chaise. Répétitions par bras.' },
  ]},
  tractions: { groupe: 'dos', muscles: 'Dos, biceps', variantes: [
    { nom: 'Suspension à la barre', mat: ['barre_traction'], mode: 'temps', min: 10, max: 30, conseil: 'Épaules engagées, ne te laisse pas pendre mollement.' },
    { nom: 'Tractions négatives', mat: ['barre_traction'], mode: 'reps', min: 3, max: 8, conseil: 'Monte avec une chaise, redescends le plus lentement possible.' },
    { nom: 'Tractions', mat: ['barre_traction'], mode: 'reps', min: 2, max: 10, conseil: 'Menton au-dessus de la barre, descente contrôlée.' },
  ]},
  biceps: { groupe: 'dos', muscles: 'Biceps', variantes: [
    { nom: 'Curl biceps', mat: ['halteres', 'elastiques'], mode: 'reps', min: 10, max: 15, conseil: 'Coudes collés au corps, ne balance pas le buste.' },
    { nom: 'Curl marteau', mat: ['halteres'], mode: 'reps', min: 10, max: 15, conseil: 'Pouces vers le haut, mouvement contrôlé.' },
    { nom: 'Curl tempo lent', mat: ['halteres'], mode: 'reps', min: 8, max: 12, conseil: '3 secondes pour redescendre.' },
  ]},

  // ----- Jambes -----
  squats: { groupe: 'jambes', muscles: 'Cuisses, fessiers', variantes: [
    { nom: 'Assis-debout sur chaise', mode: 'reps', min: 8, max: 15, conseil: "Pieds largeur d'épaules, lève-toi sans t'aider des mains." },
    { nom: 'Squats', mode: 'reps', min: 10, max: 20, conseil: "Genoux dans l'axe des pieds, poids sur les talons." },
    { nom: 'Squats tempo lent', mode: 'reps', min: 8, max: 15, conseil: '3 secondes pour descendre, remonte normalement.' },
    { nom: 'Squats bulgares', mode: 'reps', min: 6, max: 12, conseil: 'Pied arrière posé sur une chaise. Répétitions par jambe.' },
  ]},
  fentes: { groupe: 'jambes', muscles: 'Cuisses, fessiers', variantes: [
    { nom: 'Fentes arrière avec appui', mode: 'reps', min: 6, max: 12, conseil: 'Tiens-toi à une chaise. Répétitions par jambe.' },
    { nom: 'Fentes arrière', mode: 'reps', min: 6, max: 12, conseil: 'Buste droit, genou arrière proche du sol. Par jambe.' },
    { nom: 'Fentes arrière haltères', mat: ['halteres'], mode: 'reps', min: 6, max: 12, conseil: 'Un haltère dans chaque main, bras le long du corps. Par jambe.' },
    { nom: 'Fentes sautées', mode: 'reps', min: 6, max: 12, conseil: "Change de jambe en l'air, réception souple. Par jambe." },
  ]},
  goblet: { groupe: 'jambes', muscles: 'Cuisses, fessiers', variantes: [
    { nom: 'Goblet squat', mat: ['halteres', 'kettlebell'], mode: 'reps', min: 10, max: 15, conseil: 'Poids tenu contre la poitrine, coudes vers le bas.' },
    { nom: 'Goblet squat tempo lent', mat: ['halteres', 'kettlebell'], mode: 'reps', min: 8, max: 12, conseil: '3 secondes pour descendre.' },
    { nom: 'Goblet squat pause en bas', mat: ['halteres', 'kettlebell'], mode: 'reps', min: 8, max: 12, conseil: 'Marque 2 secondes en bas avant de remonter.' },
  ]},
  pont: { groupe: 'jambes', muscles: 'Fessiers, ischios', variantes: [
    { nom: 'Pont fessier', mode: 'reps', min: 10, max: 20, conseil: 'Pousse dans les talons, serre les fessiers en haut.' },
    { nom: 'Pont fessier une jambe', mode: 'reps', min: 8, max: 15, conseil: 'Bassin bien horizontal. Répétitions par jambe.' },
    { nom: 'Pont fessier lesté', mat: ['halteres', 'kettlebell'], mode: 'reps', min: 10, max: 15, conseil: 'Poids posé sur les hanches, tenu avec les mains.' },
  ]},
  swing: { groupe: 'jambes', muscles: 'Fessiers, dos', variantes: [
    { nom: 'Kettlebell swing', mat: ['kettlebell'], mode: 'reps', min: 12, max: 20, conseil: 'Le mouvement vient des hanches, pas des bras.' },
  ]},

  // ----- Abdos -----
  gainage: { groupe: 'abdos', muscles: 'Abdos, gainage', variantes: [
    { nom: 'Planche sur les genoux', mode: 'temps', min: 15, max: 40, conseil: 'Coudes sous les épaules, dos plat.' },
    { nom: 'Planche', mode: 'temps', min: 20, max: 60, conseil: 'Serre fessiers et abdos, respire normalement.' },
    { nom: "Planche toucher d'épaule", mode: 'temps', min: 20, max: 45, conseil: "Bras tendus, touche l'épaule opposée sans bouger le bassin." },
  ]},
  lateral: { groupe: 'abdos', muscles: 'Obliques', variantes: [
    { nom: 'Gainage latéral sur les genoux', mode: 'temps', min: 15, max: 30, conseil: 'Corps aligné. Change de côté à chaque tour.' },
    { nom: 'Gainage latéral', mode: 'temps', min: 15, max: 45, conseil: 'Bassin haut. Change de côté à chaque tour.' },
    { nom: 'Gainage latéral jambe levée', mode: 'temps', min: 15, max: 40, conseil: 'Lève la jambe du dessus sans laisser tomber le bassin.' },
  ]},
  crunch: { groupe: 'abdos', muscles: 'Abdos', variantes: [
    { nom: 'Crunchs', mode: 'reps', min: 10, max: 20, conseil: 'Décolle les épaules sans tirer sur la nuque.' },
    { nom: 'Crunchs vélo', mode: 'reps', min: 10, max: 24, conseil: 'Coude vers le genou opposé, lentement.' },
    { nom: 'Relevés de jambes', mode: 'reps', min: 8, max: 15, conseil: 'Bas du dos collé au sol, descente lente.' },
  ]},

  // ----- Cardio (durée de travail gérée par la séance) -----
  jacks: { groupe: 'cardio', muscles: 'Cardio', variantes: [
    c('Step jacks (sans saut)', 'Écarte un pied puis l’autre en levant les bras.'),
    c('Jumping jacks', 'Réception souple sur l’avant du pied.'),
    c('Star jumps', 'Saute en écartant bras et jambes en étoile.'),
  ]},
  genoux: { groupe: 'cardio', muscles: 'Cardio', variantes: [
    c('Marche genoux hauts', 'Monte les genoux à hauteur de hanches.'),
    c('Montées de genoux', 'Course sur place, genoux hauts, bras actifs.'),
    c('Montées de genoux rapides', 'Le plus vite possible, buste droit.'),
  ]},
  burpees: { groupe: 'cardio', muscles: 'Cardio, corps entier', variantes: [
    c('Burpees sans saut', 'Mains au sol, recule les pieds un par un, reviens et lève-toi.'),
    c('Burpees', 'Pieds en arrière d’un saut, puis saut en l’air en remontant.'),
    c('Burpees avec pompe', 'Ajoute une pompe en bas.'),
  ]},
  climbers: { groupe: 'cardio', muscles: 'Cardio, abdos', variantes: [
    c('Mountain climbers lents', 'Position de pompe, ramène un genou puis l’autre.'),
    c('Mountain climbers', 'Rythme soutenu, hanches basses.'),
    c('Mountain climbers croisés', 'Genou vers le coude opposé.'),
  ]},
  squats_cardio: { groupe: 'cardio', muscles: 'Cardio, jambes', variantes: [
    c('Squats rapides', 'Rythme soutenu, amplitude complète.'),
    c('Squats sautés', 'Réception amortie, enchaîne directement.'),
  ]},
  patineur: { groupe: 'cardio', muscles: 'Cardio, jambes', variantes: [
    c('Pas chassés latéraux', 'Reste fléchi·e, va d’un côté à l’autre.'),
    c('Patineur', 'Bondis d’une jambe sur l’autre.'),
    c('Patineur toucher au sol', 'Touche le sol de la main opposée à chaque bond.'),
  ]},
  corde: { groupe: 'cardio', muscles: 'Cardio', variantes: [
    c('Corde à sauter pieds joints', 'Petits sauts, ce sont les poignets qui tournent.', ['corde']),
    c('Corde à sauter pas de course', 'Alterne les pieds comme en courant.', ['corde']),
    c('Corde à sauter rapide', 'Le plus vite possible, sauts bas.', ['corde']),
  ]},
  step: { groupe: 'cardio', muscles: 'Cardio, jambes', variantes: [
    c('Montées sur step', 'Pose tout le pied sur le step.', ['step']),
    c('Montées sur step rapides', 'Rythme soutenu, buste droit.', ['step']),
    c('Montées step genou haut', 'Monte et lève le genou opposé.', ['step']),
  ]},
};

export const ECHAUFFEMENT = [
  'Rotations des bras', 'Cercles de hanches', 'Marche genoux hauts', 'Squats lents',
  'Rotations des épaules', 'Fentes lentes', 'Talons-fesses doux', 'Rotations des chevilles',
];

export const ETIREMENTS = [
  'Étirement des quadriceps', 'Étirement des ischio-jambiers', 'Étirement des fessiers',
  'Étirement des pectoraux contre un mur', 'Étirement des épaules', 'Étirement des triceps',
  "Posture de l'enfant", 'Étirement des mollets',
];

export const CONSEILS = {
  renfo: [
    "Expire pendant l'effort, inspire en revenant.",
    'La qualité du mouvement compte plus que la vitesse.',
    "Une douleur vive (pas la brûlure musculaire) : arrête l'exercice.",
    'Bois quelques gorgées pendant les repos.',
  ],
  cardio: [
    "Amortis les sauts sur l'avant du pied.",
    'En appartement, « Trop dur » te donne une version sans saut.',
    'Ne bloque pas ta respiration, garde un rythme régulier.',
    'Tu dois pouvoir dire quelques mots pendant les repos.',
  ],
};

// La variante est-elle faisable avec le matériel choisi ?
export const faisable = (v, materiel) => !v.mat || v.mat.some(m => materiel.includes(m));

// Exercices à faire d'un côté puis de l'autre : [premier côté, second côté]
export const COTES = {
  'Rotations des chevilles': ['pied droit', 'pied gauche'],
  'Fentes lentes': ['jambe droite devant', 'jambe gauche devant'],
  'Talons-fesses doux': ['jambe droite', 'jambe gauche'],
  'Étirement des quadriceps': ['jambe droite', 'jambe gauche'],
  'Étirement des ischio-jambiers': ['jambe droite', 'jambe gauche'],
  'Étirement des fessiers': ['jambe droite', 'jambe gauche'],
  'Étirement des mollets': ['jambe droite', 'jambe gauche'],
  'Étirement des triceps': ['bras droit', 'bras gauche'],
  'Étirement des épaules': ['bras droit', 'bras gauche'],
  'Rouleau de massage sur les cuisses': ['cuisse droite', 'cuisse gauche'],
};
