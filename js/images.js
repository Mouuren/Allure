// Images des exercices : Free Exercise DB (github.com/yuhonas/free-exercise-db), domaine public (Unlicense).
// Chaque exercice a 2 images (départ / fin du mouvement), parfois 3, que l'appli alterne pour montrer le geste.
// [identifiant, 1] = image indicative : le mouvement est proche mais pas identique. Un 3e élément donne le nombre d'images (2 par défaut).
// Burpee et Jumping_Jacks : images créées pour Allure (pas dans la base d'origine).

const BASE = 'img/ex/';

const MAP = {
  'pompes.0': ['Incline_Push-Up', 1], 'pompes.1': ['Pushups', 1], 'pompes.2': ['Pushups'], 'pompes.3': ['Push-Ups_With_Feet_Elevated'],
  'dips.0': ['Bench_Dips'], 'dips.1': ['Bench_Dips'], 'dips.2': ['Bench_Dips', 1],
  'epaules.0': ['Dumbbell_Shoulder_Press'], 'epaules.1': ['Side_Lateral_Raise'], 'epaules.2': ['Dumbbell_Shoulder_Press'],
  'superman.0': ['Superman', 1], 'superman.1': ['Superman'], 'superman.2': ['Superman', 1],
  'rowing.0': ['Bent_Over_Two-Dumbbell_Row', 1], 'rowing.1': ['Bent_Over_Two-Dumbbell_Row'], 'rowing.2': ['One-Arm_Dumbbell_Row'],
  'tractions.0': ['Pullups', 1], 'tractions.1': ['Pullups', 1], 'tractions.2': ['Pullups'],
  'biceps.0': ['Dumbbell_Bicep_Curl'], 'biceps.1': ['Hammer_Curls'], 'biceps.2': ['Dumbbell_Bicep_Curl'],
  'squats.0': ['Bodyweight_Squat', 1], 'squats.1': ['Bodyweight_Squat'], 'squats.2': ['Bodyweight_Squat'], 'squats.3': ['Split_Squat_with_Dumbbells', 1],
  'fentes.0': ['Bodyweight_Walking_Lunge', 1], 'fentes.1': ['Bodyweight_Walking_Lunge', 1], 'fentes.2': ['Dumbbell_Rear_Lunge'], 'fentes.3': ['Bodyweight_Walking_Lunge', 1],
  'goblet.0': ['Goblet_Squat'], 'goblet.1': ['Goblet_Squat'], 'goblet.2': ['Goblet_Squat'],
  'pont.0': ['Butt_Lift_Bridge'], 'pont.1': ['Single_Leg_Glute_Bridge'], 'pont.2': ['Butt_Lift_Bridge', 1],
  'swing.0': ['One-Arm_Kettlebell_Swings', 1],
  'gainage.0': ['Plank', 1], 'gainage.1': ['Plank'], 'gainage.2': ['Plank', 1],
  'lateral.0': ['Side_Bridge', 1], 'lateral.1': ['Side_Bridge'], 'lateral.2': ['Side_Bridge', 1],
  'crunch.0': ['Crunches'], 'crunch.1': ['Cross-Body_Crunch', 1], 'crunch.2': ['Flat_Bench_Lying_Leg_Raise', 1],
  'jacks.0': ['Jumping_Jacks', 1], 'jacks.1': ['Jumping_Jacks'], 'jacks.2': ['Jumping_Jacks', 1],
  'burpees.0': ['Burpee', 1, 3], 'burpees.1': ['Burpee', 0, 3], 'burpees.2': ['Burpee', 1, 3],
  'climbers.0': ['Mountain_Climbers'], 'climbers.1': ['Mountain_Climbers'], 'climbers.2': ['Mountain_Climbers', 1],
  'squats_cardio.0': ['Bodyweight_Squat', 1], 'squats_cardio.1': ['Freehand_Jump_Squat'],
  'patineur.0': ['Lateral_Bound', 1], 'patineur.1': ['Lateral_Bound'], 'patineur.2': ['Lateral_Bound', 1],
  'corde.0': ['Rope_Jumping'], 'corde.1': ['Rope_Jumping'], 'corde.2': ['Rope_Jumping'],
  'step.0': ['Step-up_with_Knee_Raise'], 'step.1': ['Step-up_with_Knee_Raise'], 'step.2': ['Step-up_with_Knee_Raise'],
};

// Échauffement et étirements : par nom
const NOMS = {
  'Rotations des bras': 'Arm_Circles', 'Rotations des épaules': 'Arm_Circles',
  'Cercles de hanches': 'Standing_Hip_Circles', 'Squats lents': 'Bodyweight_Squat', 'Fentes lentes': 'Bodyweight_Walking_Lunge',
  'Étirement des quadriceps': 'On_Your_Side_Quad_Stretch', 'Étirement des ischio-jambiers': 'Seated_Floor_Hamstring_Stretch',
  'Étirement des fessiers': 'Seated_Glute', 'Étirement des pectoraux contre un mur': 'Chest_And_Front_Of_Shoulder_Stretch',
  'Étirement des épaules': 'Shoulder_Stretch', 'Étirement des triceps': 'Triceps_Stretch',
  "Posture de l'enfant": 'Childs_Pose', 'Étirement des mollets': 'Calf_Stretch_Hands_Against_Wall',
  'Rouleau de massage sur les cuisses': 'Quadriceps-SMR',
  'Rotations des chevilles': 'Ankle_Circles', 'Talons-fesses doux': 'Single_Leg_Butt_Kick', 'Marche genoux hauts': 'Step-up_with_Knee_Raise',
};

// Étape de séance ({famille, variante} ou {nom}) → { fichiers, approx } ou null
export function imagesPour(etape) {
  let id, approx = false, n = 2;
  if (etape.image) {
    id = etape.image;
  } else if (etape.famille != null) {
    const m = MAP[`${etape.famille}.${etape.variante}`];
    if (!m) return null;
    id = m[0]; approx = !!m[1]; n = m[2] ?? 2;
  } else {
    id = NOMS[etape.base ?? etape.nom];
    if (!id) return null;
  }
  return { fichiers: Array.from({ length: n }, (_, k) => `${BASE}${id}-${k}.jpg`), approx };
}

// ---------- Affichage : deux images qui alternent pour montrer le mouvement ----------

export function htmlImage(etape, classe = '') {
  const im = imagesPour(etape);
  if (!im) return '';
  return `<span class="ex-anim ${classe}" data-f="0"${im.approx ? ' title="Image indicative : mouvement proche"' : ''}>`
    + im.fichiers.map((f, k) => `<img src="${f}" alt="" loading="lazy" onerror="${k ? 'this.remove()' : 'this.parentNode.remove()'}">`).join('') + '</span>';
}

setInterval(() => {
  document.querySelectorAll('.ex-anim').forEach(e => { e.dataset.f = (+e.dataset.f + 1) % Math.max(1, e.children.length); });
}, 1500);
