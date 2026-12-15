// المنيو الورقية: تُبنى من menu.json نفسه
import { esc, money, loadMenu, applyBrand } from './common.mjs';
const page = document.getElementById('page');
const M = await loadMenu();
const S = M.store;
applyBrand(S);
document.title = 'منيو ' + S.name;
const draft = M.products.some(p => p.needsReview);
const cats = M.categories.map(c => {
  const items = M.products.filter(p => p.categoryId === c.id && p.available !== false);
  if (!items.length) return '';
  return `<div class="cat"><h2>${esc(c.name)}</h2>${items.map(p => `<div class="it">
    <div class="row"><span>${esc(p.name)}</span><span class="dots"></span><span class="pr">${p.sizes?.length ? p.sizes.map(z => `${esc(z.name)} ${money(z.price, S.currency)}`).join(' · ') : money(p.price, S.currency)}</span></div>
    ${(p.desc && p.desc !== 'مجانًا') || p.cal != null ? `<div class="sub"><span>${esc(p.desc && p.desc !== 'مجانًا' ? p.desc : '')}</span>${p.cal != null ? `<span class="c">${p.cal} سعرة</span>` : ''}</div>` : ''}
  </div>`).join('')}${(() => { const a = items.flatMap(p => p.addons || []).filter((x, i, arr) => x.price && arr.findIndex(y => y.name === x.name) === i); return a.length ? `<div class="note">${a.map(x => `${esc(x.name)}: +${money(x.price, S.currency)}`).join(' · ')}</div>` : ''; })()}</div>`;
}).join('');
const wa = '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/></svg>';
page.innerHTML = `<div class="a4">${draft ? '<div class="draft">مسودة</div>' : ''}
  <div class="band"></div>
  <div class="head"><h1>${esc(S.name)}</h1>${S.nameEn ? `<div class="en">${esc(S.nameEn)}</div>` : ''}${S.tagline ? `<p>${esc(S.tagline)}</p>` : ''}</div>
  <div class="cols">${cats}</div>
  <div class="foot"><img src="${esc(page.dataset.qr)}" alt="QR"><div><b>اطلب من جوالك</b><span>امسح الرمز لتفتح القائمة الإلكترونية وترسل طلبك عبر واتساب</span>${S.vatIncluded ? '<span style="display:block;margin-top:1mm">الأسعار شاملة ضريبة القيمة المضافة</span>' : ''}</div></div>
  <div class="z">${wa} تصميم: zarraqai</div>
  <div class="band"></div></div>`;
document.body.dataset.ready = '1';
