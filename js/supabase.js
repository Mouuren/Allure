// Projet Supabase d'Allure (l'URL et la clé "publishable" ne sont pas secrètes : la sécurité vient des règles RLS)
const SUPABASE_URL = 'https://ioqsilclgezhabnxehkv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FhOxLNq9Xd1PnvTRbB3qGA_RXOK39Ip';

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Date du lundi de la semaine en cours, au format AAAA-MM-JJ (heure locale)
export function lundi(d = new Date()) {
  const x = new Date(d);
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  const mm = String(x.getMonth() + 1).padStart(2, '0');
  const jj = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${mm}-${jj}`;
}
