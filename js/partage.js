import { toast } from './ui.js';
import { jourCourt } from './stats.js';

// Image du bilan hebdomadaire (1080 × 1350), toujours en thème clair pour rester lisible partout.
// Elle ne contient aucune donnée personnelle sensible : séances, minutes et objectifs de la semaine.
const C = { fond: '#f2f4f7', carte: '#ffffff', texte: '#12161c', doux: '#4a5360', bleu: '#1f3fd1', orange: '#ff5a1f', piste: '#d5dbe4' };
const COND = '"Barlow Condensed", "Arial Narrow", sans-serif', TXT = '"Barlow", Arial, sans-serif';
const sansEmoji = t => t.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();

function lignes(ctx, texte, largeur) {
  const mots = texte.split(' '), out = []; let l = '';
  for (const m of mots) { const t = l ? l + ' ' + m : m; if (ctx.measureText(t).width > largeur && l) { out.push(l); l = m; } else l = t; }
  if (l) out.push(l); return out;
}
function rect(ctx, x, y, w, h, r, couleur) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = couleur; ctx.fill(); }

export async function dessinerBilan(b) {
  try { await Promise.all([document.fonts.load(`700 80px ${COND}`), document.fonts.load(`italic 700 60px ${COND}`), document.fonts.load(`500 30px ${TXT}`)]); } catch { /* polices de secours */ }
  const W = 1080, P = 72;
  const objs = b.objectifs.filter(o => o.pct !== null);
  const H = 1350;
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = cv.getContext('2d');
  ctx.fillStyle = C.fond; ctx.fillRect(0, 0, W, H);

  // En-tête
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.texte; ctx.font = `italic 700 72px ${COND}`; ctx.textAlign = 'left';
  ctx.fillText('Allure', P, 128);
  ctx.font = `500 34px ${TXT}`; ctx.fillStyle = C.doux; ctx.textAlign = 'right';
  ctx.fillText(`${jourCourt(b.lundi)} – ${jourCourt(b.fin - 86400000)}`, W - P, 126);

  // Titre
  ctx.textAlign = 'left'; ctx.fillStyle = C.texte; ctx.font = `700 118px ${COND}`;
  const titre = lignes(ctx, sansEmoji(b.message.titre) + '.', W - 2 * P);
  titre.forEach((l, i) => ctx.fillText(l, P, 280 + i * 108));
  let y = 280 + (titre.length - 1) * 108 + 56;

  // Bande de la semaine
  rect(ctx, P, y, W - 2 * P, 230, 40, C.bleu);
  const col = (W - 2 * P) / 7;
  b.jours.forEach((j, i) => {
    const cx = P + col * i + col / 2, fait = j.seances.length > 0;
    if (i) { ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(P + col * i, y + 24); ctx.lineTo(P + col * i, y + 206); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = '#fff'; ctx.font = `600 44px ${COND}`; ctx.textAlign = 'center'; ctx.fillText('LMMJVSD'[i], cx, y + 70);
    if (fait) {
      ctx.beginPath(); ctx.arc(cx, y + 142, 40, 0, Math.PI * 2); ctx.fillStyle = C.orange; ctx.fill();
      ctx.strokeStyle = C.texte; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 17, y + 143); ctx.lineTo(cx - 4, y + 156); ctx.lineTo(cx + 19, y + 129); ctx.stroke();
    } else {
      ctx.setLineDash([9, 9]); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, y + 142, 38, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  });
  y += 230 + 90;

  // Chiffres
  ctx.textAlign = 'left';
  const stats = [[`${b.n}${b.prevu ? '/' + b.prevu : ''}`, b.n > 1 ? 'séances' : 'séance'], [`${b.min}`, 'minutes']];
  stats.forEach(([v, lib], i) => {
    const x = P + i * 420;
    ctx.fillStyle = C.texte; ctx.font = `700 150px ${COND}`; ctx.fillText(v, x, y + 60);
    const w = ctx.measureText(v).width;
    ctx.fillStyle = C.doux; ctx.font = `500 40px ${TXT}`; ctx.fillText(lib, x + w + 16, y + 60);
  });
  y += 150;

  // Objectifs
  objs.slice(0, 3).forEach(o => {
    ctx.fillStyle = C.texte; ctx.font = `500 44px ${TXT}`; ctx.textAlign = 'left'; ctx.fillText(o.label, P, y + 34);
    ctx.font = `600 56px ${COND}`; ctx.textAlign = 'right'; ctx.fillText(`${o.pct} %`, W - P, y + 38);
    rect(ctx, P, y + 62, W - 2 * P, 16, 8, C.piste);
    if (o.pct > 0) rect(ctx, P, y + 62, Math.max(16, (W - 2 * P) * Math.min(100, o.pct) / 100), 16, 8, C.bleu);
    y += 130;
  });

  // Pied de page
  ctx.textAlign = 'left'; ctx.fillStyle = C.doux; ctx.font = `500 32px ${TXT}`; ctx.fillText('Ma semaine avec Allure', P, H - 64);
  return cv;
}

export async function partagerBilan(b) {
  let cv;
  try { cv = await dessinerBilan(b); } catch { toast('Impossible de créer l\'image sur cet appareil.'); return; }
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (!blob) { toast('Impossible de créer l\'image.'); return; }
  const nom = `bilan-allure-${new Date(b.lundi).toISOString().slice(0, 10)}.png`;
  const fichier = new File([blob], nom, { type: 'image/png' });
  if (navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: 'Mon bilan de la semaine' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nom });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Image enregistrée sur cet appareil');
}
