import { sb } from './supabase.js';
import { ecrirePesee } from './hors-ligne.js';
import { montrer, $, esc, aller, toast } from './ui.js';
import { etat, bloque } from './etat.js';
import { dessiner } from './graph.js';
import * as st from './stats.js';

const virgule = v => String(Math.round(v * 10) / 10).replace('.', ',');
const signe = d => (d > 0 ? '+' : d < 0 ? '−' : '') + virgule(Math.abs(d));
const PERIODES = [[4, '4 semaines'], [13, '3 mois'], [26, '6 mois'], [0, 'Tout']];
let periode = 4;

const triees = () => [...etat.poids].sort((a, b) => a.mesure_le.localeCompare(b.mesure_le));
const ts = d => new Date(d + 'T12:00').getTime();

// Évolution sur la période : dernière mesure moins la première de la période
export function evolutionPoids(semaines = 4) {
  const l = triees(); if (!l.length) return null;
  const dernier = l[l.length - 1], limite = semaines ? Date.now() - semaines * 7 * 86400000 : 0;
  const dans = l.filter(p => ts(p.mesure_le) >= limite);
  const depart = dans[0] ?? dernier;
  return { dernier, delta: Number(dernier.kg) - Number(depart.kg), nb: dans.length };
}

export function courbePoids(el, sem) {
  const limite = sem ? Date.now() - sem * 7 * 86400000 : 0;
  const pts = triees().filter(p => ts(p.mesure_le) >= limite);
  dessiner(el, {
    type: 'ligne', zoom: true, serie: 'Poids', unite: 'kg',
    points: pts.map(p => ({ x: st.jourCourt(ts(p.mesure_le)), y: Number(p.kg), tip: `${virgule(Number(p.kg))} kg` })),
    vide: 'Ajoute ta première pesée pour voir la courbe.',
  });
}

export function afficherPoids() {
  montrer('poids');
  const l = triees(), ev = evolutionPoids(periode || 0);
  const auj = st.cleJour(Date.now());
  $('po').innerHTML = `
    <header class="entete"><button class="retour solo-mobile" data-aller="tableau" aria-label="Retour">←</button><h2>Poids</h2><span class="vide"></span></header>
    <div class="po-grille">
      <div class="carte-tb po-actuel">
        ${ev ? `<p class="po-valeur">${virgule(Number(ev.dernier.kg))}<small> kg</small></p>
          <p class="aide">Dernière pesée le ${esc(new Date(ts(ev.dernier.mesure_le)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}</p>
          ${ev.nb > 1 ? `<p class="po-delta">${signe(ev.delta)} kg <span class="aide">sur la période affichée</span></p>` : ''}`
          : '<p class="aide">Aucune pesée pour l\'instant.</p>'}
      </div>
      <form class="carte-tb" id="po-form">
        <h3>Ajouter une pesée</h3>
        <label>Poids (kg) <input type="number" id="po-kg" step="0.1" min="20" max="400" inputmode="decimal" required placeholder="${ev ? virgule(Number(ev.dernier.kg)) : '60'}"></label>
        <label>Date <input type="date" id="po-date" value="${auj}" max="${auj}" required></label>
        <button class="btn" type="submit">Enregistrer</button>
        <p class="aide petit">Une seule pesée par jour : en saisir une autre le même jour remplace la première.</p>
        <p class="msg" id="po-msg"></p>
      </form>
      <div class="carte-tb po-courbe">
        <div class="tete"><h3>Évolution</h3>
          <div class="chips petits" id="po-periodes">${PERIODES.map(([n, v]) => `<button class="chip${n === periode ? ' actif' : ''}" data-p="${n}">${v}</button>`).join('')}</div>
        </div>
        <div id="po-graphe"></div>
      </div>
      <div class="carte-tb">
        <h3>Dernières pesées</h3>
        ${l.length ? `<ul class="po-liste">${[...l].reverse().slice(0, 12).map(p => `<li><span>${esc(new Date(ts(p.mesure_le)).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }))}</span><b>${virgule(Number(p.kg))} kg</b><button class="lien" data-suppr="${p.id}" aria-label="Supprimer la pesée du ${esc(p.mesure_le)}">Supprimer</button></li>`).join('')}</ul>` : '<p class="vide">Rien à afficher.</p>'}
      </div>
    </div>`;
  courbePoids($('po-graphe'), periode);
  $('po').querySelectorAll('[data-aller]').forEach(b => b.onclick = () => aller(b.dataset.aller));
  $('po-periodes').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { periode = +b.dataset.p; afficherPoids(); });
  $('po-form').onsubmit = async e => {
    e.preventDefault();
    const kg = Math.round(parseFloat($('po-kg').value.replace(',', '.')) * 10) / 10, date = $('po-date').value;
    if (!(kg >= 20 && kg <= 400)) { $('po-msg').textContent = 'Entre un poids entre 20 et 400 kg.'; return; }
    if (bloque(false)) return;
    const { data, error, hors_ligne } = await ecrirePesee({ user_id: etat.uid, mesure_le: date, kg });
    if (error) { $('po-msg').textContent = /relation|schema|poids/i.test(error.message) ? 'La table « poids » n\'existe pas encore dans Supabase : lance le script SQL fourni.' : error.message; return; }
    etat.poids = etat.poids.filter(p => p.mesure_le !== date).concat(data ?? { id: Date.now(), mesure_le: date, kg });
    toast(hors_ligne ? 'Pesée enregistrée hors ligne, elle sera envoyée plus tard' : 'Pesée enregistrée');
    afficherPoids();
  };
  $('po').querySelectorAll('[data-suppr]').forEach(b => b.onclick = async () => {
    if (bloque() || !confirm('Supprimer cette pesée ?')) return;
    await sb.from('poids').delete().eq('id', b.dataset.suppr);
    etat.poids = etat.poids.filter(p => String(p.id) !== b.dataset.suppr);
    afficherPoids();
  });
}
