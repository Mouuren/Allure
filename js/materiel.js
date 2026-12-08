export const CATALOGUE = {
  tapis:          { nom: 'Tapis' },
  halteres:       { nom: 'Haltères', poids: true },
  kettlebell:     { nom: 'Kettlebell', poids: true },
  elastiques:     { nom: 'Élastiques' },
  barre_traction: { nom: 'Barre de traction' },
  corde:          { nom: 'Corde à sauter' },
  banc:           { nom: 'Banc' },
  step:           { nom: 'Step' },
  ballon:         { nom: 'Ballon de gym' },
  rouleau:        { nom: 'Rouleau de massage' },
};

const svg = d => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const ICONES = {
  tapis:          svg('<rect x="5" y="19" width="28" height="10" rx="2"/><circle cx="37" cy="24" r="7"/><circle cx="37" cy="24" r="2.5"/>'),
  halteres:       svg('<path d="M13 24h22"/><rect x="7" y="15" width="6" height="18" rx="2"/><rect x="35" y="15" width="6" height="18" rx="2"/><path d="M4 20v8M44 20v8"/>'),
  kettlebell:     svg('<path d="M17 21v-4a7 7 0 0 1 14 0v4"/><circle cx="24" cy="31" r="11"/>'),
  elastiques:     svg('<path d="M9 33C14 14 34 14 39 33"/><rect x="5" y="33" width="8" height="7" rx="2"/><rect x="35" y="33" width="8" height="7" rx="2"/>'),
  barre_traction: svg('<path d="M5 12h38M9 12V7M39 12V7"/><path d="M18 12v8M30 12v8"/><circle cx="24" cy="25" r="3.5"/><path d="M24 29v10M19 44l5-5 5 5"/>'),
  corde:          svg('<path d="M12 7v11M36 7v11"/><path d="M12 18c0 26 24 26 24 0"/>'),
  banc:           svg('<rect x="5" y="17" width="38" height="7" rx="2"/><path d="M11 24v14M37 24v14M7 38h8M33 38h8"/>'),
  step:           svg('<path d="M5 35l5-13h28l5 13z"/><path d="M10 35v4M38 35v4"/>'),
  ballon:         svg('<circle cx="24" cy="24" r="17"/><path d="M8 20c10 5 22 5 32 0"/>'),
  rouleau:        svg('<rect x="5" y="17" width="38" height="14" rx="7"/><path d="M14 17v14M24 17v14M34 17v14"/>'),
};
