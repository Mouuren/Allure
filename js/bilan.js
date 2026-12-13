import { montrer, $, esc, aller } from './ui.js';
import { etat } from './etat.js';
import { OBJECTIFS } from './objectifs.js';
import * as st from './stats.js';
import { partagerBilan } from './partage.js';

const TYPES = { renfo: 'Renforcement', cardio: 'Cardio maison', course: 'Course', salle: 'Salle' };
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const PAR_TYPE = { muscler: ['renfo', 'salle'], endurance: ['course', 'cardio'] };   // les autres objectifs comptent toutes les séances
const ICONES = { ok: '✅', juste: '⚠️', retard: '❌' };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const virgule = v => String(Math.round(v * 10) / 10).replace('.', ',');

const plusJours = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };

// ---------- Calcul du bilan d'une semaine (lundi → dimanche) ----------

export function calculerBilan(e, lundi) {
  const fin = plusJours(lundi, 7);
  const dans = (a, b) => e.seances.filter(s => { const t = new Date(s.fait_le).getTime(); return t >= a && t < b; });
  const seances = dans(lundi, fin);
  const avant = dans(plusJours(lundi, -7), lundi);
  const plan = e.semaines.find(s => s.debut === st.cleJour(lundi));
  const prevu = plan?.nb_seances ?? null;
  const duree = plan?.duree_min ?? 30;
  const min = seances.reduce((a, s) => a + st.minutes(s), 0);
  const n = seances.length;

  // Jours de la semaine
  const jours = JOURS.map((nom, i) => {
    const d = plusJours(lundi, i);
    return { nom, seances: seances.filter(s => st.jourLocal(s.fait_le) === d) };
  });
  let enchaine = 0, serie = 0;
  for (const j of jours) { serie = j.seances.length ? serie + 1 : 0; enchaine = Math.max(enchaine, serie); }

  const ressentis = { facile: 0, correct: 0, dur: 0 };
  for (const s of seances) if (s.ressenti in ressentis) ressentis[s.ressenti]++;

  // Défis en cours
  const ctx = st.ctxDefi(e);
  const defis = e.defis.filter(d => d.statut === 'en_cours' && !d.parent_id)
    .map(d => ({ ...d, actuel: st.valeurActuelle(d.type, ctx), pct: Math.min(100, Math.round(st.valeurActuelle(d.type, ctx) / d.cible * 100)) }));

  // Objectifs de la semaine : minutes réalisées par rapport aux minutes conseillées
  const objectifs = (plan?.objectifs ?? []).map(o => {
    const def = OBJECTIFS[o];
    let pct, texte;
    if (o === 'souplesse') return { cle: o, label: def.label, pct: null, texte: 'Les étirements ne sont pas comptés : pense à ta routine après chaque séance.' };
    if (o === 'defi' && defis.length) {
      pct = Math.round(defis.reduce((a, d) => a + d.pct, 0) / defis.length);
      texte = `${pluriel(defis.length, 'défi')} en cours`;
    } else {
      const types = PAR_TYPE[o];
      const m = Math.round(seances.filter(s => !types || types.includes(s.type)).reduce((a, s) => a + st.minutes(s), 0));
      pct = Math.min(100, Math.round(m / def.min * 100));
      texte = `${m} / ${def.min} min conseillées`;
    }
    return { cle: o, label: def.label, pct, texte, statut: pct >= 100 ? 'ok' : pct >= 60 ? 'juste' : 'retard' };
  });

  // Message sur la semaine
  const r = prevu ? n / prevu : null;
  let message;
  if (!n) message = { titre: 'Semaine sans séance', texte: 'Pas de souci : une séance courte de 15 min suffit pour redémarrer en douceur.' };
  else if (r === null) message = { titre: `${pluriel(n, 'séance')} cette semaine 💪`, texte: `${Math.round(min)} min d'entraînement au total.` };
  else if (r >= 1) message = { titre: 'Semaine accomplie 🎉', texte: `Tu as fait ${n} séances sur ${prevu} prévues${n > prevu ? ' : bonus réussi' : ''}.` };
  else if (r >= 0.66) message = { titre: 'Belle semaine 👏', texte: `${n} séances sur ${prevu} : il ne t'en a manqué ${prevu - n === 1 ? 'qu\'une' : 'que ' + (prevu - n)}.` };
  else message = { titre: 'Semaine en demi-teinte', texte: `${n} séance${n > 1 ? 's' : ''} sur ${prevu}. Ce n'est pas grave : l'important est de continuer.` };

  // Conseils pour la semaine suivante
  const conseils = [];
  if (prevu && r < 0.66) conseils.push(`Vise ${pluriel(Math.max(1, n + 1), 'séance')} la semaine prochaine plutôt que ${prevu} : mieux vaut peu mais régulier.`);
  else if (prevu && r < 1) conseils.push('Fixe à l\'avance tes jours de séance (Réglages → Rappels) pour ne plus en manquer.');
  if (ressentis.dur >= 2 || (ressentis.dur >= 1 && n <= 2)) conseils.push('Plusieurs séances ont été dures : garde la même difficulté et soigne le repos entre les séries.');
  if (ressentis.facile >= 2) conseils.push('Tes séances étaient faciles : tu peux ajouter une séance ou allonger la durée. L\'appli montera aussi la difficulté.');
  if (enchaine >= 4) conseils.push(`Tu as enchaîné ${enchaine} jours de séance : place un vrai jour de repos pour bien récupérer.`);
  const faits = t => seances.some(s => t.includes(s.type));
  const cles = objectifs.map(o => o.cle);
  if (cles.includes('endurance') && !faits(['course'])) conseils.push('Pour ton objectif d\'endurance, ajoute une sortie de course ou de marche rapide.');
  if (cles.includes('muscler') && !faits(['renfo', 'salle'])) conseils.push('Pour te muscler, ajoute au moins une séance de renforcement ou de salle.');
  for (const o of objectifs) {
    if (conseils.length >= 4) break;
    if (o.pct !== null && o.statut === 'retard' && n) {
      const manque = Math.ceil((OBJECTIFS[o.cle].min * (1 - o.pct / 100)) / 15) * 15;
      if (manque > 0 && o.cle !== 'defi') conseils.push(`« ${o.label} » : il manque environ ${manque} min. Une séance de ${Math.min(Math.max(manque, 15), 60)} min de plus, ou des séances plus longues, aiderait.`);
    }
  }
  if (!conseils.length) conseils.push(n ? 'Continue comme ça : garde le même programme et la même régularité.' : 'Choisis tes jours de séance en début de semaine et active les rappels.');

  return {
    lundi, fin, plan, n, prevu, min: Math.round(min), duree, jours, ressentis, objectifs, defis, message, conseils: conseils.slice(0, 4),
    avant: { n: avant.length, min: Math.round(avant.reduce((a, s) => a + st.minutes(s), 0)) },
  };
}

// Semaine affichée par défaut : la semaine en cours, sauf le lundi (on regarde la semaine qui vient de finir)
export const lundiParDefaut = (now = Date.now()) => {
  const l = st.debutSemaine(now);
  return new Date(now).getDay() === 1 ? plusJours(l, -7) : l;
};

// Le bilan est « à l'honneur » du dimanche 18 h jusqu'au lundi soir
export function bilanEnAvant(now = Date.now()) {
  const d = new Date(now);
  return d.getDay() === 1 || (d.getDay() === 0 && d.getHours() >= 18);
}

// ---------- Page ----------

let decalage = 0;          // en semaines, par rapport à la semaine par défaut

const delta = (v, av, unite = '') => {
  const d = v - av;
  return d === 0 ? `= semaine précédente` : `${d > 0 ? '+' : '−'}${Math.abs(d)}${unite} vs semaine précédente`;
};

export function afficherBilan(reset = true) {
  if (reset === true) decalage = 0;
  montrer('bilan');
  const lundi = plusJours(lundiParDefaut(), 7 * decalage);
  const b = calculerBilan(etat, lundi);
  const dim = plusJours(lundi, 6);
  const provisoire = decalage === 0 && lundi === st.debutSemaine(Date.now()) && !bilanEnAvant();
  const premiere = Math.min(...etat.seances.map(s => new Date(s.fait_le).getTime()), Date.now());

  $('bi').innerHTML = `
    <header class="entete"><button class="retour solo-mobile" data-aller="accueil" aria-label="Retour">←</button><h2>Bilan de la semaine</h2><span class="vide"></span></header>
    <div class="bi-nav">
      <button class="lien" id="bi-prec" ${lundi <= st.debutSemaine(premiere) ? 'disabled' : ''}>← Précédente</button>
      <b>${st.jourCourt(lundi)} – ${st.jourCourt(dim)}${provisoire ? ' · en cours' : ''}</b>
      <button class="lien" id="bi-suiv" ${decalage >= 0 ? 'disabled' : ''}>Suivante →</button>
    </div>
    <div class="carte-tb bi-titre"><h3>${b.message.titre}</h3><p>${esc(b.message.texte)}</p>${provisoire ? '<p class="aide petit">La semaine n\'est pas finie : ce bilan est provisoire.</p>' : ''}</div>

    <div class="bi-grille">
      <div class="carte-tb">
        <h3>Ta semaine</h3>
        <div class="bi-jours">${b.jours.map(j => `<div class="bi-jour ${j.seances.length ? 'fait' : ''}" title="${j.seances.map(s => TYPES[s.type]).join(', ')}"><i>${j.seances.length ? '✓' : ''}</i><span>${j.nom}</span></div>`).join('')}</div>
        <div class="bi-stats">
          <div><b>${b.n}${b.prevu ? `<small>/${b.prevu}</small>` : ''}</b><span>séances</span><em>${delta(b.n, b.avant.n)}</em></div>
          <div><b>${b.min}<small> min</small></b><span>d'entraînement</span><em>${delta(b.min, b.avant.min, ' min')}</em></div>
          <div><b>${b.ressentis.dur ? b.ressentis.dur : '0'}</b><span>séance${b.ressentis.dur > 1 ? 's' : ''} dure${b.ressentis.dur > 1 ? 's' : ''}</span><em>${b.ressentis.facile} facile${b.ressentis.facile > 1 ? 's' : ''}</em></div>
        </div>
      </div>

      <div class="carte-tb">
        <h3>Objectifs de la semaine</h3>
        ${b.objectifs.map(o => `<div class="bi-obj"><p>${o.pct === null ? '➖' : ICONES[o.statut]} <b>${o.label}</b>${o.pct === null ? '' : ` · ${o.pct} %`}</p>
          ${o.pct === null ? '' : `<div class="barre-prog"><i style="width:${o.pct}%"></i></div>`}<p class="aide petit">${esc(o.texte)}</p></div>`).join('')
          || '<p class="vide">Aucun objectif enregistré pour cette semaine.</p>'}
        ${b.defis.length ? `<h3 class="bi-sous">Défis</h3>${b.defis.map(d => `<div class="bi-obj"><p>🎯 <b>${esc(st.TYPES_DEFI[d.type]?.label ?? d.type)}</b> · ${virgule(d.actuel)} / ${virgule(d.cible)} ${st.TYPES_DEFI[d.type]?.unite ?? ''}</p><div class="barre-prog"><i style="width:${d.pct}%"></i></div></div>`).join('')}` : ''}
      </div>

      <div class="carte-tb bi-conseils">
        <h3>Pour la semaine prochaine</h3>
        <ul>${b.conseils.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        <button class="btn secondaire" id="bi-semaine">Choisir mes séances</button>
        <button class="btn" id="bi-image">Partager en image</button>
      </div>
    </div>`;

  $('bi').querySelectorAll('[data-aller]').forEach(x => x.onclick = () => aller(x.dataset.aller));
  $('bi-prec').onclick = () => { decalage--; afficherBilan(false); };
  $('bi-suiv').onclick = () => { decalage++; afficherBilan(false); };
  $('bi-semaine').onclick = () => aller('semaine');
  $('bi-image').onclick = () => partagerBilan(b);
}
