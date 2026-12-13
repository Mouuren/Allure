// Mini-bibliothèque de graphiques SVG (barres / ligne), avec info-bulle et vue en tableau.
const W = 600, H = 220, M = { g: 42, d: 12, h: 14, b: 28 };

const joli = (max, entier) => {
  if (entier && max <= 4) return 1;
  const e = 10 ** Math.floor(Math.log10(max / 4 || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (max / (m * e) <= 4) return entier ? Math.max(1, m * e) : m * e;
  return 10 * e;
};
const nb = v => String(Math.round(v * 10) / 10).replace('.', ',');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// cfg : { points:[{x, y, tip}], type:'barres'|'ligne', serie, unite, ref:[{y}], refNom, vide }
export function dessiner(el, cfg) {
  const { points, type = 'ligne', serie = '', unite = '', ref = null, refNom = '', vide = 'Pas encore de données.', entier = false } = cfg;
  if (!points.length) { el.innerHTML = `<p class="vide">${vide}</p>`; return; }

  const vals = points.map(p => p.y).concat(ref ? ref.map(r => r?.y) : []).filter(v => v != null);
  // zoom : l'axe ne part pas de 0 (utile pour le poids, qui varie peu)
  const vmax = Math.max(...vals, 1), vmin = cfg.zoom ? Math.min(...vals) : 0;
  const pas = joli(cfg.zoom ? Math.max(vmax - vmin, 1) : vmax, entier);
  const bas = cfg.zoom ? Math.floor(vmin / pas) * pas : 0;
  const max = cfg.zoom ? Math.max(bas + pas, Math.ceil(vmax / pas) * pas) : Math.max(pas, Math.ceil(vmax / pas) * pas);
  const n = points.length, iw = W - M.g - M.d, ih = H - M.h - M.b;
  const band = iw / n;
  const px = i => type === 'barres' ? M.g + band * (i + .5) : M.g + (n === 1 ? iw / 2 : iw * i / (n - 1));
  const py = v => M.h + ih - (v - bas) / (max - bas) * ih;

  let svg = '';
  for (let v = bas; v <= max + 1e-9; v += pas) {
    svg += `<line class="gr" x1="${M.g}" x2="${W - M.d}" y1="${py(v)}" y2="${py(v)}"/>`
      + `<text class="ax" x="${M.g - 8}" y="${py(v) + 4}" text-anchor="end">${nb(v)}</text>`;
  }
  const saut = Math.ceil(n / 7);
  points.forEach((p, i) => {
    if (i % saut === 0 || i === n - 1 && saut === 1)
      svg += `<text class="ax" x="${px(i)}" y="${H - 8}" text-anchor="middle">${esc(p.x)}</text>`;
  });

  if (type === 'barres') {
    const bw = Math.min(band * .6, 30);
    points.forEach((p, i) => {
      if (!p.y) return;
      const x = px(i) - bw / 2, y = py(p.y), h = M.h + ih - y, r = Math.min(4, h);
      svg += `<path class="s1" d="M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${y + h}Z"/>`;
    });
    if (ref) ref.forEach((r, i) => {
      if (r?.y == null) return;
      svg += `<line class="s2 ref" x1="${px(i) - bw / 2 - 3}" x2="${px(i) + bw / 2 + 3}" y1="${py(r.y)}" y2="${py(r.y)}"/>`;
    });
  } else {
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${px(i)},${py(p.y)}`).join('');
    svg += `<path class="s1l" d="${d}"/>`;
    points.forEach((p, i) => { svg += `<circle class="s1p" cx="${px(i)}" cy="${py(p.y)}" r="4.5"/>`; });
  }
  svg += `<line class="cross" y1="${M.h}" y2="${M.h + ih}" x1="0" x2="0" hidden/>`;
  points.forEach((p, i) => {
    svg += `<rect class="hit" data-i="${i}" x="${px(i) - (type === 'barres' ? band : iw / Math.max(1, n - 1)) / 2}" y="0" width="${type === 'barres' ? band : Math.max(24, iw / Math.max(1, n - 1))}" height="${H}"/>`;
  });

  const legende = ref
    ? `<p class="legende"><span><i class="s1"></i>${esc(serie)}</span><span><i class="s2 trait"></i>${esc(refNom)}</span></p>` : '';
  const tableau = `<details class="donnees"><summary>Voir en tableau</summary><table><thead><tr><th></th><th>${esc(serie || unite)}</th>${ref ? `<th>${esc(refNom)}</th>` : ''}</tr></thead><tbody>`
    + points.map((p, i) => `<tr><td>${esc(p.x)}</td><td>${p.tip ? esc(p.tip) : nb(p.y) + ' ' + esc(unite)}</td>${ref ? `<td>${ref[i]?.y != null ? nb(ref[i].y) : '–'}</td>` : ''}</tr>`).join('')
    + '</tbody></table></details>';

  el.innerHTML = `${legende}<div class="gwrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(serie)}">${svg}</svg><div class="tt" hidden></div></div>${tableau}`;

  const tt = el.querySelector('.tt');
  const montrerTip = i => {
    const p = points[i];
    let txt = `<b>${esc(p.x)}</b><br>${p.tip ? esc(p.tip) : nb(p.y) + ' ' + esc(unite)}`;
    if (ref?.[i]?.y != null) txt += `<br><span class="doux">${esc(refNom)} : ${nb(ref[i].y)}</span>`;
    tt.innerHTML = txt;
    tt.hidden = false;
    const pct = px(i) / W * 100;
    tt.style.left = `${pct}%`;
    tt.style.transform = pct > 70 ? 'translateX(-100%)' : pct < 30 ? 'translateX(0)' : 'translateX(-50%)';
    const c = el.querySelector('.cross');
    c.setAttribute('x1', px(i)); c.setAttribute('x2', px(i)); c.removeAttribute('hidden');
  };
  const cacher = () => { tt.hidden = true; el.querySelector('.cross')?.setAttribute('hidden', ''); };
  el._cacher = cacher;
  el.querySelectorAll('.hit').forEach(h => {
    h.onmouseenter = h.onpointerdown = () => montrerTip(+h.dataset.i);
  });
  el.querySelector('svg').onmouseleave = cacher;
}

// Au toucher, l'info-bulle reste jusqu'à un appui ailleurs
document.addEventListener('pointerdown', e => {
  document.querySelectorAll('.gwrap').forEach(w => { if (!w.contains(e.target)) w.parentNode._cacher?.(); });
});
