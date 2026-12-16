// واجهة الزبون للقائمة البسيطة: عرض، بحث، أقسام، تخصيص، سلة، إرسال الطلب إلى واتساب
import { esc, money, loadMenu, applyBrand, zfoot } from './common.mjs';

const app = document.getElementById('app');
const KEY = 'zmenu:' + location.pathname;
const store_ = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} }
};

let M, S, cur;
let cart = store_.get(':cart', []);
let cust = store_.get(':cust', { name: '', phone: '', type: '', address: '', table: '', note: '' });
const params = new URLSearchParams(location.search);
if (params.get('table')) { cust.type = 'dinein'; cust.table = params.get('table'); }

const $ = s => document.querySelector(s);
const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); };
const unit = (p, sizeIdx, addons) => {
  const base = p.sizes?.length ? p.sizes[sizeIdx ?? 0].price : p.price;
  return base + addons.reduce((s, i) => s + (p.addons[i]?.price || 0), 0);
};
const lineTotal = l => { const p = byId(l.id); return p ? Math.round(unit(p, l.size, l.addons) * l.qty * 100) / 100 : 0; };
const byId = id => M.products.find(p => p.id === id);
const subtotal = () => Math.round(cart.reduce((s, l) => s + lineTotal(l), 0) * 100) / 100;
const save = () => { cart = cart.filter(l => byId(l.id)); store_.set(':cart', cart); store_.set(':cust', cust); renderBar(); };

function shell() {
  const st = S;
  app.innerHTML = `
  <header class="hero"><div class="wrap">
    <div class="logo">${st.logoImage ? `<img src="${esc(st.logoImage)}" alt="">` : esc(st.logo || '🍽️')}</div>
    <div><h1>${esc(st.name)} ${st.nameEn ? `<span class="en">${esc(st.nameEn)}</span>` : ''}</h1>
      ${st.tagline ? `<p>${esc(st.tagline)}</p>` : ''}
      <span class="status ${st.isOpen ? '' : 'closed'}"><i></i>${st.isOpen ? 'مفتوح الآن' : 'مغلق حاليًا'}</span>
      ${/^https:\/\//.test(st.location || '') ? `<a class="status" href="${esc(st.location)}" target="_blank" rel="noopener" style="color:#fff;text-decoration:none;margin-inline-start:6px">📍 موقعنا</a>` : ''}</div>
  </div></header>
  <div class="wrap">
    <div class="searchbox"><input class="search" id="q" type="search" placeholder="ابحث عن صنف…" autocomplete="off"></div>
    ${st.notice ? `<div class="notice">${esc(st.notice)}</div>` : ''}
  </div>
  <nav class="cats"><div class="wrap"><div class="row" id="cats"></div></div></nav>
  <main class="wrap" id="list"></main>
  <div class="wrap">${st.vatIncluded ? '<p class="vat" style="text-align:center;margin-top:16px">الأسعار شاملة ضريبة القيمة المضافة · السعرات الحرارية لكل صنف</p>' : ''}${zfoot()}</div>
  <div class="cartbar hidden" id="bar"><button id="openCart"><span><span class="n" id="n">0</span>عرض السلة</span><span id="sum"></span></button></div>`;
  $('#q').addEventListener('input', e => renderList(e.target.value.trim()));
  $('#openCart').onclick = openCart;
}

function card(p) {
  const off = p.available === false;
  const from = p.sizes?.length > 1 ? '<small>يبدأ من </small>' : '';
  return `<button class="item ${off ? 'off' : ''}" data-id="${p.id}" ${off ? 'disabled' : ''}>
    <div class="ph">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(p.emoji || '🍽️')}'))">` : esc(p.emoji || '🍽️')}</div>
    <div class="body"><h3>${esc(p.name)}</h3>${p.desc ? `<div class="desc">${esc(p.desc)}</div>` : ''}
      <div class="foot"><div><div class="price">${from}${off ? 'غير متوفر' : money(p.price, S.currency)}</div>${p.cal != null ? `<div class="cal">${p.cal} سعرة حرارية</div>` : ''}</div>
      ${off || p.price == null ? '' : '<span class="add">+</span>'}</div></div></button>`;
}

function renderList(q = '') {
  const norm = s => s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const nq = norm(q);
  const html = M.categories.map(c => {
    const items = M.products.filter(p => p.categoryId === c.id && (!q || norm(p.name + ' ' + (p.desc || '')).includes(nq)));
    if (!items.length) return '';
    return `<section class="sec" id="sec-${c.id}"><h2>${esc(c.icon || '')} ${esc(c.name)}</h2><div class="list">${items.map(card).join('')}</div></section>`;
  }).join('');
  $('#list').innerHTML = html || '<div class="empty">لا توجد نتائج</div>';
  $('#cats').innerHTML = M.categories.map((c, i) => `<button class="cat ${i ? '' : 'on'}" data-c="${c.id}">${esc(c.icon || '')} ${esc(c.name)}</button>`).join('');
  document.querySelectorAll('.item').forEach(b => b.onclick = () => openItem(byId(b.dataset.id)));
  document.querySelectorAll('.cat').forEach(b => b.onclick = () => document.getElementById('sec-' + b.dataset.c)?.scrollIntoView());
}

// تمييز القسم الظاهر أثناء التمرير
function spy() {
  let on = null;
  document.querySelectorAll('.sec').forEach(s => { if (s.getBoundingClientRect().top < 120) on = s.id.slice(4); });
  document.querySelectorAll('.cat').forEach((b, i) => {
    const a = on ? b.dataset.c === on : i === 0;
    if (a && !b.classList.contains('on')) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    b.classList.toggle('on', a);
  });
}

function sheet(html) {
  const sh = document.createElement('div');
  sh.className = 'shade';
  sh.innerHTML = `<div class="sheet"><button class="x" aria-label="إغلاق">✕</button>${html}</div>`;
  sh.onclick = e => { if (e.target === sh || e.target.classList.contains('x')) close(); };
  const close = () => { sh.remove(); document.body.style.overflow = ''; };
  document.body.appendChild(sh); document.body.style.overflow = 'hidden';
  return { el: sh, close };
}

function openItem(p) {
  if (!p || p.available === false) return;
  let size = 0, addons = [], qty = 1;
  const s = sheet(`
    <div class="img">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.emoji || '🍽️')}</div>
    <div class="in"><h3>${esc(p.name)}</h3>
      ${p.desc ? `<p class="desc" style="color:var(--mute);margin-top:6px;line-height:1.6">${esc(p.desc)}</p>` : ''}
      ${p.cal != null ? `<p class="cal" style="margin-top:4px">${p.cal} سعرة حرارية</p>` : ''}
      ${p.sizes?.length ? `<div class="grp"><b>الحجم</b>${p.sizes.map((z, i) => `<label class="opt"><input type="radio" name="sz" value="${i}" ${i ? '' : 'checked'}><span>${esc(z.name)}</span><em>${money(z.price, S.currency)}</em></label>`).join('')}</div>` : ''}
      ${p.addons?.length ? `<div class="grp"><b>إضافات</b>${p.addons.map((a, i) => `<label class="opt"><input type="checkbox" value="${i}"><span>${esc(a.name)}</span><em>${a.price ? '+' + money(a.price, S.currency) : 'مجانًا'}</em></label>`).join('')}</div>` : ''}
      <label class="l">ملاحظات</label><textarea class="field" id="inote" placeholder="مثال: بدون مخلل"></textarea>
      <div class="qtyrow"><div class="qty"><button data-d="1">+</button><span id="iq">1</span><button data-d="-1">−</button></div>
      <button class="primary" id="iadd"></button></div></div>`);
  const el = s.el;
  const upd = () => { el.querySelector('#iq').textContent = qty; el.querySelector('#iadd').textContent = `أضف للسلة · ${money(Math.round(unit(p, size, addons) * qty * 100) / 100, S.currency)}`; };
  el.querySelectorAll('input[name=sz]').forEach(r => r.onchange = () => { size = +r.value; upd(); });
  el.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = () => { addons = [...el.querySelectorAll('input[type=checkbox]:checked')].map(x => +x.value); upd(); });
  el.querySelectorAll('.qty button').forEach(b => b.onclick = () => { qty = Math.max(1, qty + +b.dataset.d); upd(); });
  el.querySelector('#iadd').onclick = () => {
    const note = el.querySelector('#inote').value.trim();
    const same = cart.find(l => l.id === p.id && (l.size ?? 0) === size && l.addons.join() === addons.join() && l.note === note);
    if (same) same.qty += qty; else cart.push({ id: p.id, size: p.sizes?.length ? size : null, addons, note, qty });
    save(); s.close(); toast('أُضيف إلى السلة');
  };
  upd();
}

function lineName(l) {
  const p = byId(l.id);
  const parts = [];
  if (l.size != null && p.sizes?.[l.size]) parts.push(p.sizes[l.size].name);
  l.addons.forEach(i => p.addons?.[i] && parts.push(p.addons[i].name));
  return { name: p.name, extra: parts.join('، '), note: l.note };
}

function openCart() {
  const types = Object.entries({ delivery: 'توصيل', pickup: 'استلام', dinein: 'محلي' }).filter(([k]) => S.orderTypes?.[k] !== false);
  if (!types.find(([k]) => k === cust.type)) cust.type = types[0]?.[0] || 'pickup';
  const s = sheet(`<div class="in" style="padding-top:20px"><h3>سلتك</h3><div id="lines"></div>
    <label class="l">نوع الطلب</label><div class="seg" id="types">${types.map(([k, v]) => `<button data-t="${k}">${v}</button>`).join('')}</div>
    <label class="l">الاسم</label><input class="field" id="cname" value="${esc(cust.name)}" autocomplete="name">
    <label class="l">الجوال</label><input class="field" id="cphone" inputmode="tel" value="${esc(cust.phone)}" autocomplete="tel">
    <div id="addrBox"><label class="l">العنوان</label><textarea class="field" id="caddr" placeholder="الحي، الشارع، علامة مميزة">${esc(cust.address)}</textarea></div>
    <div id="tableBox"><label class="l">رقم الطاولة</label><input class="field" id="ctable" inputmode="numeric" value="${esc(cust.table)}"></div>
    <label class="l">ملاحظة على الطلب</label><input class="field" id="cnote" value="${esc(cust.note)}">
    <div id="totals" style="margin-top:14px"></div><div class="err" id="err"></div>
    <div style="margin-top:14px"><button class="primary" id="send">أرسل الطلب عبر واتساب</button></div></div>`);
  const el = s.el;
  const draw = () => {
    if (!cart.length) { s.close(); return; }
    el.querySelector('#lines').innerHTML = cart.map((l, i) => { const n = lineName(l); return `<div class="cline"><div class="t"><div>${esc(n.name)}</div>${n.extra ? `<small>${esc(n.extra)}</small>` : ''}${n.note ? `<small>ملاحظة: ${esc(n.note)}</small>` : ''}<small>${money(lineTotal(l), S.currency)}</small></div>
      <div class="qty"><button data-i="${i}" data-d="1">+</button><span>${l.qty}</span><button data-i="${i}" data-d="-1">−</button></div></div>`; }).join('');
    el.querySelectorAll('#lines button').forEach(b => b.onclick = () => { const l = cart[+b.dataset.i]; l.qty += +b.dataset.d; if (l.qty < 1) cart.splice(+b.dataset.i, 1); save(); draw(); });
    const fee = cust.type === 'delivery' ? (S.deliveryFee || 0) : 0;
    el.querySelector('#totals').innerHTML = `<div class="tot"><span>المجموع</span><span>${money(subtotal(), S.currency)}</span></div>
      ${fee ? `<div class="tot"><span>رسوم التوصيل</span><span>${money(fee, S.currency)}</span></div>` : ''}
      <div class="tot big"><span>الإجمالي</span><span>${Math.round((subtotal() + fee) * 100) / 100} ${S.currency}</span></div>
      ${S.vatIncluded ? '<div class="vat">الأسعار شاملة الضريبة</div>' : ''}`;
    el.querySelectorAll('#types button').forEach(b => b.classList.toggle('on', b.dataset.t === cust.type));
    el.querySelector('#addrBox').classList.toggle('hidden', cust.type !== 'delivery');
    el.querySelector('#tableBox').classList.toggle('hidden', cust.type !== 'dinein');
  };
  el.querySelectorAll('#types button').forEach(b => b.onclick = () => { cust.type = b.dataset.t; save(); draw(); });
  const read = () => { cust.name = el.querySelector('#cname').value.trim(); cust.phone = el.querySelector('#cphone').value.trim(); cust.address = el.querySelector('#caddr').value.trim(); cust.table = el.querySelector('#ctable').value.trim(); cust.note = el.querySelector('#cnote').value.trim(); save(); };
  el.querySelectorAll('.field').forEach(f => f.onchange = read);
  el.querySelector('#send').onclick = () => {
    read();
    const err = el.querySelector('#err');
    const fee = cust.type === 'delivery' ? (S.deliveryFee || 0) : 0;
    if (!S.isOpen) return err.textContent = 'المحل مغلق حاليًا.';
    if (!cust.name || !cust.phone) return err.textContent = 'اكتب الاسم ورقم الجوال.';
    if (cust.type === 'delivery' && !cust.address) return err.textContent = 'اكتب عنوان التوصيل.';
    if (cust.type === 'dinein' && !cust.table) return err.textContent = 'اكتب رقم الطاولة.';
    if (S.minOrder && subtotal() < S.minOrder) return err.textContent = `الحد الأدنى للطلب ${money(S.minOrder, S.currency)}.`;
    err.textContent = '';
    const typeName = { delivery: 'توصيل', pickup: 'استلام من المحل', dinein: 'محلي' }[cust.type];
    const lines = cart.map(l => { const n = lineName(l); return `• ${l.qty} × ${n.name}${n.extra ? ` (${n.extra})` : ''} = ${money(lineTotal(l), S.currency)}${n.note ? `\n   ملاحظة: ${n.note}` : ''}`; });
    const msg = [`طلب جديد من القائمة الإلكترونية — ${S.name}`, '', ...lines, '',
      fee ? `رسوم التوصيل: ${money(fee, S.currency)}` : '', `الإجمالي: ${Math.round((subtotal() + fee) * 100) / 100} ${S.currency}`, '',
      `نوع الطلب: ${typeName}`, `الاسم: ${cust.name}`, `الجوال: ${cust.phone}`,
      cust.type === 'delivery' ? `العنوان: ${cust.address}` : '', cust.type === 'dinein' ? `الطاولة: ${cust.table}` : '',
      cust.note ? `ملاحظة: ${cust.note}` : ''].join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const a = document.createElement('a');
    a.href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(msg)}`; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    cart = []; save(); s.close(); toast('فُتح واتساب لإرسال الطلب');
  };
  draw();
}

function renderBar() {
  const n = cart.reduce((s, l) => s + l.qty, 0);
  $('#bar').classList.toggle('hidden', !n);
  $('#n').textContent = n;
  $('#sum').textContent = `${subtotal()} ${S.currency}`;
}

(async () => {
  try { M = await loadMenu(); } catch { app.innerHTML = '<div class="empty">تعذّر تحميل القائمة، أعد المحاولة.</div>'; return; }
  S = M.store; document.title = S.name + (S.nameEn ? ' | ' + S.nameEn : '');
  applyBrand(S); shell(); renderList(); save();
  addEventListener('scroll', spy, { passive: true });
})();
