export function montrer(id) {
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== id);
  window.scrollTo(0, 0);
}

export const $ = id => document.getElementById(id);
