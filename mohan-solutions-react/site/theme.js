// Light, dark or automatic appearance. This runs in <head>, before the page is drawn, so the wrong
// colours never flash. Without JavaScript, style.css still follows the device.
(() => {
  // Browsers without light-dark() always get the light page, so they get no switch either.
  if (!window.CSS?.supports('color', 'light-dark(#fff, #000)')) return;

  const KEY = 'appearance';
  const PAPER = { light: '#ffffff', dark: '#11131a' }; // Matches --paper in style.css.
  const root = document.documentElement;

  // Reading or writing storage throws where the visitor has blocked it.
  const saved = () => {
    try {
      const value = localStorage.getItem(KEY);
      return Object.hasOwn(PAPER, value) ? value : 'auto';
    } catch {
      return 'auto';
    }
  };
  const save = (value) => {
    try {
      if (value === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, value);
    } catch {}
  };

  const apply = (value) => {
    root.dataset.appearance = value;
    // The colour of the browser's own bars. Each tag names the device setting it is for.
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.content = PAPER[value] ?? PAPER[meta.media.includes('dark') ? 'dark' : 'light'];
    });
    const input = document.querySelector(`.appearance [value="${value}"]`);
    if (input) input.checked = true;
  };
  const refresh = () => root.dataset.appearance !== saved() && apply(saved());

  apply(saved());

  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.appearance);
    document.querySelector('.appearance')?.addEventListener('change', (e) => {
      const { value } = e.target;
      save(value);
      if (document.startViewTransition && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        document.startViewTransition(() => apply(value));
      } else {
        apply(value);
      }
    });
  });

  // Keep up with a choice made in another tab, or made after this page was cached or prerendered.
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', (e) => e.persisted && refresh());
  document.addEventListener('prerenderingchange', refresh);
})();
