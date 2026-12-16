// أدوات مشتركة بين واجهة الزبون والمنيو الورقية
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const money = (n, cur = 'ر.س') => {
  if (n === null || n === undefined) return 'اسأل عن السعر';
  if (n === 0) return 'مجانًا';
  const v = Number.isInteger(n) ? n : n.toFixed(2);
  return `${v} ${cur}`;
};

export async function loadMenu(url = 'menu.json') {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('menu.json');
  const m = await r.json();
  m.categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  m.products.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return m;
}

export function applyBrand(store) {
  const root = document.documentElement.style;
  if (store.primaryColor) root.setProperty('--p', store.primaryColor);
  const font = store.font === 'Cairo' ? 'Cairo' : 'Tajawal';
  root.setProperty('--font', `'${font}'`);
  if (font === 'Cairo') { // Tajawal محلي من shared/fonts، وCairo فقط من Google
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;700;800&display=swap';
    document.head.appendChild(l);
  }
  document.body.classList.add('t-' + (store.theme || 'restaurant'));
}

const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';

export function zfoot() {
  const text = encodeURIComponent('السلام عليكم، شفت المنيو الإلكترونية وأبغى أستفسر عن تصميم منيو لمحلي');
  return `<footer class="zfoot"><a href="https://wa.me/966552721966?text=${text}" target="_blank" rel="noopener">${WA_ICON}<span>تصميم: zarraqai</span></a></footer>`;
}
