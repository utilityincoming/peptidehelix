const root = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>('.theme-switch');
const system = matchMedia('(prefers-color-scheme: dark)');
let preference: string | null = null;
try { preference = localStorage.getItem('ph-theme'); } catch { /* Storage may be disabled. */ }
function applyTheme() {
  root.dataset.theme = preference ?? (system.matches ? 'dark' : 'light');
  toggle?.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
}
applyTheme();
system.addEventListener('change', applyTheme);
if (toggle) toggle.hidden = false;
toggle?.addEventListener('click', () => {
  preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  try { localStorage.setItem('ph-theme', preference); } catch { /* Session-only preference. */ }
});

