import { sb } from './supabase.js';
import { montrer, $, toast } from './ui.js';
import { etat, charger, bloque } from './etat.js';
import { ecrireSeance } from './hors-ligne.js';
import { htmlImage } from './images.js';
import { genererCourse, progresserCourse, fcMax, allureTexte, allureNombre } from './course.js';
import { FAMILLES } from './exercices.js';
import { genererSeance, choisirVariante, etapesCotes } from './generateur.js';
import { progresser, progresserCardio } from './progression.js';
import { afficherAccueil } from './accueil.js';
import { genererSalle, equivalent, chargePour, etapeSerie, kg, EXOS } from './salle.js';

const ZONES = { jambes: 'Jambes', haut: 'Haut du corps', abdos: 'Abdos', dos: 'Dos', cardio: 'Cardio' };
const NIV = [['facile', 'Facile'], ['correct', 'Bien'], ['dur', 'Dur']];
let ressentiGlobal = null, zones = {};

// Fin de séance : ressenti global, ressenti par zone (facultatif) et note
function initFin() {
  ressentiGlobal = null; zones = {};
  document.querySelectorAll('[data-ressenti]').forEach(b => b.classList.remove('actif'));
  $('fin-enreg').disabled = true;
  $('fin-note').value = '';
  const groupes = ['renfo', 'cardio'].includes(s.type)
    ? [...new Set(s.etapes.filter(e => e.phase === 'travail').map(e => FAMILLES[e.famille].groupe))] : [];
  $('fin-zones').hidden = groupes.length < 2;
  $('fin-zones-liste').innerHTML = groupes.map(g => `<div class="zone"><span>${ZONES[g]}</span><div class="chips">${NIV.map(([k, l]) => `<button type="button" class="chip" data-zone="${g}" data-niv="${k}">${l}</button>`).join('')}</div></div>`).join('');
  $('fin-zones-liste').querySelectorAll('.chip').forEach(c => c.onclick = () => {
    const { zone, niv } = c.dataset;
    if (zones[zone] === niv) delete zones[zone]; else zones[zone] = niv;
    $('fin-zones-liste').querySelectorAll(`[data-zone="${zone}"]`).forEach(x => x.classList.toggle('actif', zones[zone] === x.dataset.niv));
  });
}
const extrasFin = () => ({
  ...($('fin-note').value.trim() ? { note: $('fin-note').value.trim().slice(0, 500) } : {}),
  ...(Object.keys(zones).length ? { ressenti_zones: { ...zones } } : {}),
});

const PHASES = { echauffement: 'Échauffement', repos: 'Repos', retour: 'Retour au calme' };

let params, s;                       // paramètres et séance générée
let i, fin, pauseReste, minuteur, debut, dernierBip, wakeLock, audio;
let faits, passes, tropDur, minutesFaites = 1, actifMs = 0, dernierTic = null;

export function preparerSeance(p) {
  params = p;
  s = p.type === 'course' ? genererCourse(p) : p.type === 'salle' ? genererSalle(p) : genererSeance(p);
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
  if (s.type === 'salle') {
    $('ap-titre').textContent = `Salle · ${s.duree} min`;
    $('ap-infos').textContent = `${s.exos.length} exercices · ${s.series} séries de ${s.reps} · repos ${s.repos} s`;
    $('ap-liste').innerHTML = s.exos.map(e => `
      <li>${htmlImage({ image: e.image }, 'mini')}<div><strong>${e.nom}</strong><span>${e.muscles}${e.charge ? ` · ${kg(e.poids)} kg` : ''}${e.tag ? ` · ${e.tag}` : ''}</span></div><b>${e.series} × ${e.reps}</b></li>`).join('');
    $('ap-conseils').innerHTML = s.astuces.map(a => `<p>💡 ${a}</p>`).join('');
    $('ap-conseils').hidden = !s.astuces.length;
    $('ap-changer').hidden = false;
    return montrer('apercu');
  }
  $('ap-changer').hidden = false;
  $('ap-titre').textContent = `${s.type === 'cardio' ? 'Cardio' : 'Renfo'} · ${s.duree} min`;
  $('ap-infos').textContent = `${s.tours} tour${s.tours > 1 ? 's' : ''}${s.alterne ? ' (circuits A et B en alternance)' : ''} · échauffement ${s.tEchauf / 60} min · retour au calme ${s.tRetour / 60} min`;
  $('ap-liste').innerHTML = s.exos.map((e, k) => `${s.alterne && k === 0 ? '<li class="ap-sep">Circuit A : tours 1, 3, 5</li>' : ''}${e.circuit === 'B' && s.exos[k - 1]?.circuit !== 'B' ? '<li class="ap-sep">Circuit B : tours 2, 4, 6</li>' : ''}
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
    etapes: noms.flatMap(nom => etapesCotes(nom, secondes, { phase: 'retour', libelle: 'Étirements' }, Math.round(secondes * 0.6))) };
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
  $('seance').dataset.type = s.type;
  $('se-barre').style.width = `${(i / s.etapes.length) * 100}%`;
  $('se-phase').textContent = e.phase === 'travail' && !e.libelle ? `Tour ${e.tour}/${s.tours}` : e.libelle ?? PHASES[e.phase];
  $('se-img').innerHTML = htmlImage(e.phase === 'repos' ? suivante ?? {} : e);
  $('se-nom').textContent = e.nom;
  $('se-conseil').textContent = s.type === 'course' || s.type === 'salle' || (e.phase === 'travail' && s.conseils) ? e.conseil ?? '' : '';
  $('se-suivant').textContent = suivante ? `Ensuite : ${suivante.nom}${suivante.salle && suivante.charge ? ' · ' + kg(suivante.poids) + ' kg' : ''}` : 'Dernière étape !';
  $('se-trop-dur').hidden = e.phase !== 'travail' || s.type === 'course';
  $('se-trop-dur').textContent = s.type === 'salle' ? 'Trop lourd' : 'Trop dur';
  const salle = !!e.salle;
  $('se-indispo').hidden = !salle;
  $('se-charge').hidden = !(salle && e.charge);
  $('se-ch-aide').hidden = !salle || !e.suggere || e.serie !== 1;
  if (salle) {
    $('se-ch-val').value = kg(e.poids);
    $('se-ch-aide').textContent = e.suggere;
  }
  $('se-passer').textContent = e.phase === 'repos' ? 'Passer le repos' : 'Passer';

  if (e.mode === 'reps') {
    $('se-valeur').textContent = `× ${e.valeur}`;
    $('se-unite').textContent = e.poids && !e.salle ? `répétitions · ${e.poids} kg` : 'répétitions';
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
  if (s.type === 'salle') {            // trop lourd : on baisse la charge pour le reste de l'exercice
    if (e.charge && e.poids - e.pas >= e.pas) {
      changerCharge(e.poids - e.pas);
      return toast(`On baisse à ${kg(s.etapes[i].poids)} kg.`);
    }
    return suivant(false);
  }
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

// Charge (salle) : appliquée à cette série et aux suivantes du même exercice
function changerCharge(v) {
  const e = s.etapes[i];
  if (!e?.salle || !e.charge || !(v >= 0)) return;
  v = Math.round(v * 2) / 2;
  for (const x of s.etapes.slice(i)) if (x.salle && x.exoId === e.exoId) x.poids = v;
  $('se-ch-val').value = kg(v);
}
$('se-ch-moins').onclick = () => changerCharge(s.etapes[i].poids - s.etapes[i].pas);
$('se-ch-plus').onclick = () => changerCharge(s.etapes[i].poids + s.etapes[i].pas);
$('se-ch-val').onchange = () => changerCharge(parseFloat($('se-ch-val').value.replace(',', '.')));
$('se-ch-val').onfocus = () => $('se-ch-val').select();

// Machine indisponible : on remplace l'exercice par un équivalent pour les séries restantes
$('se-indispo').onclick = () => {
  const e = s.etapes[i];
  s.indispos.add(e.exoId);
  const ex = equivalent(e.exoId, s.ids, s.indispos);
  if (!ex) { toast('Pas de remplacement disponible : exercice passé.'); return suivant(false); }
  s.ids.add(ex.id);
  const reste = s.etapes.slice(i).filter(x => x.salle && x.exoId === e.exoId);
  const c = chargePour(ex);
  for (const x of reste) Object.assign(x, etapeSerie(ex, x.serie, s.series, x.valeur, c), { phase: 'travail' });
  const exo = s.exos.find(x => x.id === e.exoId);
  if (exo) Object.assign(exo, ex, { poids: c.poids, tag: c.tag, msg: c.msg });
  toast(`Remplacé par : ${ex.nom}`);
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
  const nb = s.type === 'salle' ? Object.keys(faits).length : Object.values(faits).reduce((a, b) => a + b, 0);
  $('fin-resume').textContent = `${minutes} min · ${nb} exercice${nb > 1 ? 's' : ''} réalisé${nb > 1 ? 's' : ''}`;
  $('fin-ressenti').hidden = false;
  $('fin-accueil').hidden = true;
  $('fin-msg').textContent = '';
  initFin();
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
  initFin();
  montrer('fin');
}

const nombre = id => parseFloat($(id).value.replace(',', '.'));
// Distance et allure sont indépendantes : avec des pauses, l'allure de la montre n'est pas durée ÷ distance

const MSG_HL = nom => `${nom} enregistrée hors ligne ✅ Elle sera envoyée dès que tu retrouves du réseau.`;

async function enregistrerCourse(ressenti) {
  const duree = nombre('fc-duree'), dist = nombre('fc-dist');
  const entier = id => parseInt($(id).value) || null;
  if (!(duree > 0)) return erreur({ message: 'Indique la durée.' });
  if (s.montre && !(dist > 0)) return erreur({ message: 'Indique la distance affichée par ta montre.' });
  const bpmMoyen = s.montre ? entier('fc-bpm') : null, bpmMax = s.montre ? entier('fc-bpmmax') : null;
  const fc = fcMax(etat.profil.age);

  $('fin-enreg').disabled = true;
  const ligne = {
    user_id: etat.uid, type: 'course', duree_prevue_min: s.duree, duree_reelle_min: duree, distance_km: dist > 0 ? dist : null,
    bpm_moyen: bpmMoyen, bpm_max: bpmMax, ressenti, ...extrasFin(), materiel_utilise: [],
  };
  const allure = allureNombre($('fc-allure').value);
  const extra = { avec_montre: s.montre, effort: entier('fc-effort'), denivele_m: entier('fc-deniv'), allure_min_km: allure > 0 ? allure : null };
  const prev = etat.progression.course;
  const p = progresserCourse({ palier: s.palier, compteur: prev?.variante === s.palier ? prev.reps_cible : 0, ressenti, bpmMoyen, bpmMax, fc });
  const r = await ecrireSeance({ seance: ligne, extra, progs: [{ user_id: etat.uid, famille: 'course', variante: p.palier, reps_cible: p.compteur, maj_le: new Date().toISOString() }] });
  if (r.error) return erreur(r.error);
  if (!r.hors_ligne) await charger(etat.uid);
  const msgs = [r.hors_ligne ? MSG_HL('Sortie') : 'Sortie enregistrée ✅'];
  if (dist > 0) msgs.push(`${String(dist).replace('.', ',')} km${allure > 0 ? ' à ' + allureTexte(allure) + ' min/km' : ''}.`);
  if (bpmMax && bpmMax > fc) msgs.push(`Ton BPM max (${bpmMax}) dépasse ta FC max théorique (${fc}) : ralentis la prochaine fois.`);
  msgs.push(p.msg);
  $('fin-msg').textContent = msgs.join(' ');
  $('fin-course').hidden = true;
  $('fin-ressenti').hidden = true;
  $('fin-accueil').hidden = false;
}

async function enregistrerSalle(ressenti) {
  const uid = etat.uid;
  $('fin-enreg').disabled = true;
  // Un enregistrement par exercice : nombre de séries faites et dernière charge utilisée
  const parExo = new Map();
  for (const e of s.etapes) if (e.phase === 'travail' && e.salle) parExo.set(e.exoId, e);   // la dernière étape porte la charge finale
  const lignes = [], charges = [];
  const maintenant = new Date().toISOString();
  for (const e of parExo.values()) {
    const fait = faits[e.famille] ?? 0;
    lignes.push({ user_id: uid, exercice: e.famille, series: fait, reps: e.valeur, duree_s: null, poids_kg: e.charge ? e.poids : null, passe: !fait });
    if (fait && e.charge) charges.push({ user_id: uid, exercice: e.famille, poids_kg: e.poids, maj_le: maintenant });
  }
  const r = await ecrireSeance({
    seance: { user_id: uid, type: 'salle', duree_prevue_min: s.duree, duree_reelle_min: minutesFaites, ressenti, ...extrasFin(), materiel_utilise: [] },
    exos: lignes, charges,
  });
  if (r.error) return erreur(r.error);
  if (!r.hors_ligne) await charger(uid);
  const msgs = [r.hors_ligne ? MSG_HL('Séance') : 'Séance enregistrée ✅ Tes charges sont mémorisées.'];
  const prochaines = [...parExo.values()].filter(e => faits[e.famille] && e.charge).map(e => ({ ex: EXOS[e.exoId], c: chargePour(EXOS[e.exoId]) }))
    .filter(({ c }, k, tous) => c.derniere != null && c.poids > c.derniere).slice(0, 3);
  if (prochaines.length) msgs.push(`La prochaine fois, on essaie : ${prochaines.map(({ ex, c }) => `${ex.nom} ${kg(c.poids)} kg`).join(', ')}.`);
  if (ressenti === 'dur') msgs.push('On garde ou on allège les charges la prochaine fois.');
  $('fin-msg').textContent = msgs.join(' ');
  $('fin-ressenti').hidden = true;
  $('fin-accueil').hidden = false;
}

async function enregistrer(ressenti) {
  if (bloque(false)) return;
  if (s.type === 'salle') return enregistrerSalle(ressenti);
  if (s.type === 'course') return enregistrerCourse(ressenti);
  $('fin-enreg').disabled = true;
  const uid = etat.uid;

  // État final de chaque exercice (variante éventuellement baissée en cours de séance)
  const finales = {};
  for (const e of s.etapes) if (e.phase === 'travail') finales[e.famille] = e;
  const exos = Object.values(finales);

  const lignes = exos.map(e => ({
    user_id: uid,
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
    const p = progresser(e.famille, e.variante, e.valeur, zones[FAMILLES[e.famille].groupe] ?? ressenti, tropDur.has(e.famille), params.materiel);
    if (p.plafond && e.poids) plafonds.add(e.poids);
    progs.push({ user_id: uid, famille: e.famille, variante: p.variante, reps_cible: p.reps_cible, maj_le: maintenant });
  }
  if (exos.some(e => FAMILLES[e.famille].groupe === 'cardio'))
    progs.push({ user_id: uid, famille: 'cardio_intervalle', variante: 0, reps_cible: progresserCardio(s.travailCardio, zones.cardio ?? ressenti), maj_le: maintenant });

  const r = await ecrireSeance({
    seance: { user_id: uid, type: s.type, duree_prevue_min: s.duree, duree_reelle_min: minutesFaites, ressenti, ...extrasFin(), materiel_utilise: params.materiel },
    exos: lignes, progs,
  });
  if (r.error) return erreur(r.error);
  if (!r.hors_ligne) await charger(uid);
  const msgs = [r.hors_ligne ? MSG_HL('Séance') : 'Séance enregistrée ✅'];
  if (ressenti === 'facile') msgs.push('On augmente un peu la prochaine fois.');
  if (ressenti === 'dur') msgs.push('On allège la prochaine fois.');
  if (plafonds.size) msgs.push(`Tu arrives au bout de ce que permettent tes haltères de ${[...plafonds].join(' / ')} kg : des plus lourds deviendraient utiles.`);
  $('fin-msg').textContent = msgs.join(' ');
  $('fin-ressenti').hidden = true;
  $('fin-accueil').hidden = false;
}

function erreur(e) {
  $('fin-msg').textContent = 'Erreur : ' + e.message;
  $('fin-enreg').disabled = !ressentiGlobal;
}

document.querySelectorAll('[data-ressenti]').forEach(b => b.onclick = () => {
  ressentiGlobal = b.dataset.ressenti;
  document.querySelectorAll('[data-ressenti]').forEach(x => x.classList.toggle('actif', x === b));
  $('fin-enreg').disabled = false;
});
$('fin-enreg').onclick = () => ressentiGlobal && enregistrer(ressentiGlobal);
$('fin-accueil').onclick = () => afficherAccueil();
