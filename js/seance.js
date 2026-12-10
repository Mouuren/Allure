import { sb } from './supabase.js';
import { montrer, $, toast } from './ui.js';
import { etat, charger, bloque } from './etat.js';
import { htmlImage } from './images.js';
import { genererCourse, progresserCourse, fcMax, allureTexte, allureNombre } from './course.js';
import { FAMILLES } from './exercices.js';
import { genererSeance, choisirVariante } from './generateur.js';
import { progresser, progresserCardio } from './progression.js';
import { afficherAccueil } from './accueil.js';

const PHASES = { echauffement: 'Échauffement', repos: 'Repos', retour: 'Retour au calme' };

let params, s;                       // paramètres et séance générée
let i, fin, pauseReste, minuteur, debut, dernierBip, wakeLock, audio;
let faits, passes, tropDur, minutesFaites = 1, actifMs = 0, dernierTic = null;

export function preparerSeance(p) {
  params = p;
  s = p.type === 'course' ? genererCourse(p) : genererSeance(p);
  afficherApercu();
}

// ---------- Aperçu ----------

const detail = e => e.mode === 'reps' ? `× ${e.valeur}` : `${e.valeur} s`;

function afficherApercu() {
  if (s.type === 'course') {
    $('ap-titre').textContent = `Course · ${s.duree} min`;
    $('ap-infos').textContent = `${s.mode === 'endurance' ? 'Endurance' : 'Vitesse (fractionné)'} · ${s.montre ? `zone cible ${s.zone[0]}–${s.zone[1]} bpm` : 'sans montre'}`;
    $('ap-liste').innerHTML = s.apercu.map(e => `<li><div><strong>${e.nom}</strong><span>${e.detail}</span></div></li>`).join('');
    $('ap-conseils').innerHTML = s.astuces.map(a => `<p>💡 ${a}</p>`).join('');
    $('ap-conseils').hidden = !s.conseils;
    $('ap-changer').hidden = true;
    return montrer('apercu');
  }
  $('ap-changer').hidden = false;
  $('ap-titre').textContent = `${s.type === 'cardio' ? 'Cardio' : 'Renfo'} · ${s.duree} min`;
  $('ap-infos').textContent = `${s.tours} tour${s.tours > 1 ? 's' : ''} · échauffement ${s.tEchauf / 60} min · retour au calme ${s.tRetour / 60} min`;
  $('ap-liste').innerHTML = s.exos.map(e => `
    <li>${htmlImage(e, 'mini')}<div><strong>${e.nom}</strong><span>${e.muscles}${e.poids ? ` · ${e.poids} kg` : ''}</span></div><b>${detail(e)}</b></li>`).join('');
  $('ap-conseils').innerHTML = s.astuces.map(a => `<p>💡 ${a}</p>`).join('');
  $('ap-conseils').hidden = !s.astuces.length;
  montrer('apercu');
}

$('ap-retour').onclick = () => montrer('demarrer');
$('ap-changer').onclick = () => preparerSeance(params);
$('ap-go').onclick = lancer;

// Routine libre (étirements) : même écran guidé, rien n'est enregistré
export function lancerRoutine(noms, secondes) {
  params = { materiel: [] };
  s = { type: 'etirements', libre: true, tours: 1, conseils: false,
    etapes: noms.map(nom => ({ phase: 'retour', libelle: 'Étirements', nom, mode: 'temps', valeur: secondes })) };
  lancer();
}

// ---------- Séance guidée ----------

function lancer() {
  i = 0; debut = Date.now(); actifMs = 0; dernierTic = null;
  faits = {}; passes = {}; tropDur = new Set();
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
  navigator.wakeLock?.request('screen').then(w => wakeLock = w).catch(() => {});
  montrer('seance');
  etape();
}

function bip(freq = 880, duree = 0.2) {
  navigator.vibrate?.(duree * 1000);
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = freq;
  g.gain.value = 0.2;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duree);
}

function arreter() {
  clearInterval(minuteur);
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

function etape() {
  clearInterval(minuteur);
  pauseReste = null;
  dernierBip = null;
  dernierTic = null;
  if (i >= s.etapes.length) return terminer();

  const e = s.etapes[i];
  const suivante = s.etapes.slice(i + 1).find(x => x.phase !== 'repos');

  $('seance').dataset.phase = e.phase;
  $('se-barre').style.width = `${(i / s.etapes.length) * 100}%`;
  $('se-phase').textContent = e.phase === 'travail' ? `Tour ${e.tour}/${s.tours}` : e.libelle ?? PHASES[e.phase];
  $('se-img').innerHTML = htmlImage(e.phase === 'repos' ? suivante ?? {} : e);
  $('se-nom').textContent = e.nom;
  $('se-conseil').textContent = s.type === 'course' || (e.phase === 'travail' && s.conseils) ? e.conseil ?? '' : '';
  $('se-suivant').textContent = suivante ? `Ensuite : ${suivante.nom}` : 'Dernière étape !';
  $('se-trop-dur').hidden = e.phase !== 'travail' || s.type === 'course';
  $('se-passer').textContent = e.phase === 'repos' ? 'Passer le repos' : 'Passer';

  if (e.mode === 'reps') {
    $('se-valeur').textContent = `× ${e.valeur}`;
    $('se-unite').textContent = e.poids ? `répétitions · ${e.poids} kg` : 'répétitions';
    $('se-action').textContent = "C'est fait";
  } else {
    $('se-unite').textContent = 'secondes';
    $('se-action').textContent = 'Pause';
    fin = Date.now() + e.valeur * 1000;
    tic();
    minuteur = setInterval(tic, 200);
  }
}

function tic() {
  const n = Date.now();
  if (dernierTic) actifMs += Math.min(n - dernierTic, 1000);
  dernierTic = n;
  const reste = Math.ceil((fin - Date.now()) / 1000);
  $('se-valeur').textContent = Math.max(0, reste);
  if (reste <= 3 && reste > 0 && reste !== dernierBip) { dernierBip = reste; bip(520, 0.08); }
  if (reste <= 0) { bip(880, 0.3); suivant(true); }
}

function suivant(fait) {
  const e = s.etapes[i];
  if (e.phase === 'travail') {
    const compteur = fait ? faits : passes;
    compteur[e.famille] = (compteur[e.famille] ?? 0) + 1;
  }
  i++;
  etape();
}

$('se-action').onclick = () => {
  const e = s.etapes[i];
  if (e.mode === 'reps') return suivant(true);
  if (pauseReste === null) {
    pauseReste = fin - Date.now();
    clearInterval(minuteur);
    dernierTic = null;
    $('se-action').textContent = 'Reprendre';
  } else {
    fin = Date.now() + pauseReste;
    pauseReste = null;
    dernierTic = null;
    minuteur = setInterval(tic, 200);
    $('se-action').textContent = 'Pause';
  }
};

$('se-passer').onclick = () => suivant(false);

// Trop dur : on passe à la variante plus facile pour le reste de la séance
$('se-trop-dur').onclick = () => {
  const e = s.etapes[i];
  const v = FAMILLES[e.famille].variantes;
  const j = e.variante > 0 ? choisirVariante(e.famille, e.variante - 1, params.materiel) : -1;

  if (j < 0 || j >= e.variante) {          // rien de plus facile : on passe l'exercice
    tropDur.add(e.famille);
    return suivant(false);
  }
  for (const x of s.etapes.slice(i)) {
    if (x.famille !== e.famille) continue;
    const cardio = FAMILLES[x.famille].groupe === 'cardio';
    Object.assign(x, { variante: j, nom: v[j].nom, conseil: v[j].conseil, mode: v[j].mode, valeur: cardio ? x.valeur : v[j].min });
  }
  etape();
};

$('se-quitter').onclick = () => {
  if (!confirm('Arrêter la séance ? Elle ne sera pas enregistrée.')) return;
  arreter();
  afficherAccueil();
};

// ---------- Fin et enregistrement ----------

function terminer() {
  arreter();
  if (s.libre) { afficherAccueil(); toast('Routine terminée, bien joué 🧘'); return; }
  if (s.type === 'course') return finCourse();
  $('fin-course').hidden = true;
  const minutes = minutesFaites = Math.max(1, Math.round((Date.now() - debut) / 60000));
  const nb = Object.values(faits).reduce((a, b) => a + b, 0);
  $('fin-resume').textContent = `${minutes} min · ${nb} exercice${nb > 1 ? 's' : ''} réalisé${nb > 1 ? 's' : ''}`;
  $('fin-ressenti').hidden = false;
  $('fin-accueil').hidden = true;
  $('fin-msg').textContent = '';
  document.querySelectorAll('[data-ressenti]').forEach(b => b.disabled = false);
  montrer('fin');
}

function finCourse() {
  const min = Math.max(1, Math.round(actifMs / 6000) / 10);
  $('fin-resume').textContent = `${String(min).replace('.', ',')} min de sortie (pauses non comptées)`;
  $('fc-duree').value = min;
  for (const id of ['fc-dist', 'fc-allure', 'fc-effort', 'fc-bpm', 'fc-bpmmax', 'fc-deniv']) $(id).value = '';
  $('fc-bpm-bloc').hidden = $('fc-bpmmax-bloc').hidden = !s.montre;
  $('fin-course').hidden = false;
  $('fin-ressenti').hidden = false;
  $('fin-accueil').hidden = true;
  $('fin-msg').textContent = '';
  document.querySelectorAll('[data-ressenti]').forEach(b => b.disabled = false);
  montrer('fin');
}

const nombre = id => parseFloat($(id).value.replace(',', '.'));
// Distance et allure sont indépendantes : avec des pauses, l'allure de la montre n'est pas durée ÷ distance

async function enregistrerCourse(ressenti) {
  const duree = nombre('fc-duree'), dist = nombre('fc-dist');
  const entier = id => parseInt($(id).value) || null;
  if (!(duree > 0)) return erreur({ message: 'Indique la durée.' });
  if (s.montre && !(dist > 0)) return erreur({ message: 'Indique la distance affichée par ta montre.' });
  const bpmMoyen = s.montre ? entier('fc-bpm') : null, bpmMax = s.montre ? entier('fc-bpmmax') : null;
  const fc = fcMax(etat.profil.age);

  document.querySelectorAll('[data-ressenti]').forEach(b => b.disabled = true);
  const ligne = {
    user_id: etat.uid, type: 'course', duree_prevue_min: s.duree, duree_reelle_min: duree, distance_km: dist > 0 ? dist : null,
    bpm_moyen: bpmMoyen, bpm_max: bpmMax, ressenti, materiel_utilise: [],
  };
  const allure = allureNombre($('fc-allure').value);
  const extra = { avec_montre: s.montre, effort: entier('fc-effort'), denivele_m: entier('fc-deniv'), allure_min_km: allure > 0 ? allure : null };
  let { error } = await sb.from('seances').insert({ ...ligne, ...extra });
  if (error && /column|schema/i.test(error.message)) ({ error } = await sb.from('seances').insert(ligne));   // colonnes facultatives pas encore créées
  if (error) return erreur(error);

  const prev = etat.progression.course;
  const p = progresserCourse({ palier: s.palier, compteur: prev?.variante === s.palier ? prev.reps_cible : 0, ressenti, bpmMoyen, bpmMax, fc });
  const { error: e2 } = await sb.from('progression_exercices').upsert({ user_id: etat.uid, famille: 'course', variante: p.palier, reps_cible: p.compteur, maj_le: new Date().toISOString() });
  if (e2) return erreur(e2);

  await charger(etat.uid);
  const msgs = ['Sortie enregistrée ✅'];
  if (dist > 0) msgs.push(`${String(dist).replace('.', ',')} km${allure > 0 ? ' à ' + allureTexte(allure) + ' min/km' : ''}.`);
  if (bpmMax && bpmMax > fc) msgs.push(`Ton BPM max (${bpmMax}) dépasse ta FC max théorique (${fc}) : ralentis la prochaine fois.`);
  msgs.push(p.msg);
  $('fin-msg').textContent = msgs.join(' ');
  $('fin-course').hidden = true;
  $('fin-ressenti').hidden = true;
  $('fin-accueil').hidden = false;
}

async function enregistrer(ressenti) {
  if (bloque()) return;
  if (s.type === 'course') return enregistrerCourse(ressenti);
  document.querySelectorAll('[data-ressenti]').forEach(b => b.disabled = true);
  const uid = etat.uid;

  const { data: seance, error } = await sb.from('seances')
    .insert({ user_id: uid, type: s.type, duree_prevue_min: s.duree, duree_reelle_min: minutesFaites, ressenti, materiel_utilise: params.materiel })
    .select('id').single();
  if (error) return erreur(error);

  // État final de chaque exercice (variante éventuellement baissée en cours de séance)
  const finales = {};
  for (const e of s.etapes) if (e.phase === 'travail') finales[e.famille] = e;
  const exos = Object.values(finales);

  const lignes = exos.map(e => ({
    user_id: uid, seance_id: seance.id,
    exercice: `${e.famille}.${e.variante}`,
    series: faits[e.famille] ?? 0,
    reps: e.mode === 'reps' ? e.valeur : null,
    duree_s: e.mode === 'temps' ? e.valeur : null,
    poids_kg: e.poids ?? null,
    passe: !faits[e.famille],
  }));

  const maintenant = new Date().toISOString();
  const progs = [], plafonds = new Set();
  for (const e of exos) {
    if (!faits[e.famille] && !tropDur.has(e.famille)) continue;   // exercice passé : pas de changement
    const p = progresser(e.famille, e.variante, e.valeur, ressenti, tropDur.has(e.famille), params.materiel);
    if (p.plafond && e.poids) plafonds.add(e.poids);
    progs.push({ user_id: uid, famille: e.famille, variante: p.variante, reps_cible: p.reps_cible, maj_le: maintenant });
  }
  if (exos.some(e => FAMILLES[e.famille].groupe === 'cardio'))
    progs.push({ user_id: uid, famille: 'cardio_intervalle', variante: 0, reps_cible: progresserCardio(s.travailCardio, ressenti), maj_le: maintenant });

  const res = await Promise.all([
    lignes.length ? sb.from('seance_exercices').insert(lignes) : {},
    progs.length ? sb.from('progression_exercices').upsert(progs) : {},
  ]);
  const err = res.find(r => r.error)?.error;
  if (err) return erreur(err);

  await charger(uid);
  const msgs = ['Séance enregistrée ✅'];
  if (ressenti === 'facile') msgs.push('On augmente un peu la prochaine fois.');
  if (ressenti === 'dur') msgs.push('On allège la prochaine fois.');
  if (plafonds.size) msgs.push(`Tu arrives au bout de ce que permettent tes haltères de ${[...plafonds].join(' / ')} kg : des plus lourds deviendraient utiles.`);
  $('fin-msg').textContent = msgs.join(' ');
  $('fin-ressenti').hidden = true;
  $('fin-accueil').hidden = false;
}

function erreur(e) {
  $('fin-msg').textContent = 'Erreur : ' + e.message;
  document.querySelectorAll('[data-ressenti]').forEach(b => b.disabled = false);
}

document.querySelectorAll('[data-ressenti]').forEach(b => b.onclick = () => enregistrer(b.dataset.ressenti));
$('fin-accueil').onclick = () => afficherAccueil();
