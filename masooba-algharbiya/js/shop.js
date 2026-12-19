/* ZARRAQAI — واجهة الزبون */
(function () {
  'use strict';
  const { $, $$, esc, LS, P } = ZQ;
  const app = $('#app');
  const qs = new URLSearchParams(location.search);
  let menu, store, cats = [], prods = [], couponInfo = null, sheet = null;
  let cartKey = 'zq_cart';
  const S = { cart: [], type: null, table: null, customer: { name: '', phone: '', address: '' }, car: { brand: '', color: '', plate: '' }, payment: null, coupon: '', note: '' };

  const BRANDS = [['تويوتا', 'Toyota'], ['هيونداي', 'Hyundai'], ['نيسان', 'Nissan'], ['كيا', 'Kia'], ['شفروليه', 'Chevrolet'], ['فورد', 'Ford'], ['لكزس', 'Lexus'], ['جي إم سي', 'GMC'],
    ['مازدا', 'Mazda'], ['هوندا', 'Honda'], ['ميتسوبيشي', 'Mitsubishi'], ['مرسيدس', 'Mercedes'], ['بي إم دبليو', 'BMW'], ['جيلي', 'Geely'], ['شانجان', 'Changan'], ['إم جي', 'MG'],
    ['جيتور', 'Jetour'], ['هافال', 'Haval'], ['لاند روفر', 'Land Rover'], ['لوسيد', 'Lucid'], ['سير', 'Ceer'], ['دودج', 'Dodge'], ['جيب', 'Jeep'], ['إيسوزو', 'Isuzu']];
  const COLORS = [['أبيض', '#FFFFFF'], ['أسود', '#151515'], ['فضي', '#C9CDD2'], ['رمادي', '#7D838A'], ['أحمر', '#C62828'], ['أزرق', '#1E63C9'], ['كحلي', '#1C2D4F'],
    ['بيج', '#D9C7A5'], ['بني', '#6D4C33'], ['أخضر', '#2E7D32'], ['ذهبي', '#C8A23C'], ['برتقالي', '#E8711A']];
  const TYPE_HINT = { pickup: 'الاستلام من المحل', curbside: 'الاستلام في السيارة', dinein: 'الطلب محليًا', tables: 'الطلب من طاولتك', delivery: 'التوصيل' };
  const ICONS = {
    search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    check: '<svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-17"/></svg>'
  };

  /* ───── تحميل ───── */
  async function boot() {
    try {
      await ZQ.api.init();
      menu = await ZQ.api.menu();
    } catch (e) { return renderError(e); }
    if (ZQ.api.mode === 'preview') document.body.classList.add('has-pv');
    store = menu.store || {};
    ZQ.applyStore(store);
    document.title = (store.name || 'المنيو') + ' | المنيو';
    cats = (menu.categories || []).filter((c) => !c.hidden).sort((a, b) => (a.order || 0) - (b.order || 0));
    prods = (menu.products || []).filter((p) => !p.hidden).sort((a, b) => (a.order || 0) - (b.order || 0));
    cartKey = 'zq_cart_' + encodeURIComponent(store.name || 'x').slice(0, 40);
    const saved = LS.get(cartKey, {});
    S.cart = (saved.cart || []).filter((l) => P.isOrderable(prods.find((p) => p.id === l.productId)));
    const cust = LS.get('zq_customer', {});
    Object.assign(S.customer, cust.customer || {}); Object.assign(S.car, cust.car || {});
    const types = P.enabledTypes(store);
    const t = parseInt(qs.get('table'), 10);
    if (t > 0 && store.orderTypes && store.orderTypes.tables) { S.type = 'tables'; S.table = t; S.tableFromUrl = true; }
    else if (store.orderTypes && store.orderTypes.dinein && t > 0) { S.type = 'dinein'; }
    else S.type = types.indexOf(saved.type) > -1 ? saved.type : types[0] || null;
    const pays = P.enabledPayments(store);
    S.payment = pays.indexOf(cust.payment) > -1 ? cust.payment : (pays.length === 1 ? pays[0] : null);
    render();
  }

  function renderError(e) {
    app.innerHTML = '<div class="empty" style="padding-top:90px"><div class="ei">📡</div><h3>تعذّر تحميل المنيو</h3><p>' + esc(e && e.message || 'تحقق من الاتصال وحاول مرة أخرى') +
      '</p><button class="btn primary" id="retry">إعادة المحاولة</button></div><footer class="foot">' + ZQ.adminFootLink() + ZQ.footerHTML() + '</footer>';
    $('#retry').onclick = () => location.reload();
  }

  const saveCart = () => LS.set(cartKey, { cart: S.cart, type: S.type });
  const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const prodImg = (p, cls) => '<div class="' + cls + '"><div class="em" aria-hidden="true">' + esc(p.emoji || '🍽️') + '</div>' +
    (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" onload="this.classList.add(\'ld\')" onerror="this.remove()">' : '');
  function priceHTML(p) {
    const mp = P.minPrice(p);
    if (p.needsReview || mp === null) return '<span class="price ask">اسأل عن السعر</span>';
    const from = Array.isArray(p.sizes) && p.sizes.length > 1 ? '<span class="from">يبدأ من</span>' : '';
    return '<span class="price">' + from + ZQ.money(mp, store) + '</span>';
  }
  const inCart = (id) => S.cart.filter((l) => l.productId === id).reduce((a, l) => a + l.qty, 0);
  const isSimple = (p) => !(p.sizes && p.sizes.length > 1) && !(p.addons && p.addons.length) && !P.choiceGroups(p).length;

  /* ───── الرسم ───── */
  function render() {
    const open = store.isOpen !== false;
    const types = P.enabledTypes(store);
    const wa = String(store.whatsapp || '').replace(/\D/g, '');
    const logo = store.logoImage ? '<img src="' + esc(store.logoImage) + '" alt="">' : esc(store.logo || '🍽️');
    let hint = '';
    if (S.type === 'tables' && S.table) hint = 'طلبك على <span class="tablebadge">🍽️ طاولة ' + S.table + '</span>';
    else if (types.length) hint = 'متاح: ' + types.map((t) => TYPE_HINT[t]).join('، ');
    app.innerHTML =
      '<header class="hero"><div class="hero-in"><div class="logo">' + logo + '</div><div><h1>' + esc(store.name || 'المنيو') + '</h1>' +
      (store.tagline ? '<p class="tag">' + esc(store.tagline) + '</p>' : '') + '</div></div>' +
      '<div class="hero-meta"><span class="chip ' + (open ? '' : 'closed') + '"' + (store.hours ? ' title="' + esc(store.hours) + '"' : '') + '><span class="dot"></span>' + (open ? 'مفتوح الآن' : 'مغلق الآن') + '</span>' +
      (store.location ? '<a class="chip" href="' + esc(store.location) + '" target="_blank" rel="noopener">' + ICONS.pin + 'موقعنا</a>' : '') +
      (wa.length >= 9 ? '<a class="chip" href="' + ZQ.waLink(wa, 'السلام عليكم') + '" target="_blank" rel="noopener">' + ZQ.WA_ICON + 'واتساب</a>' : '') +
      (store.hours ? '<span class="chip">🕒 ' + esc(store.hours) + '</span>' : '') + '</div></header>' +
      (!open ? '<div class="notice closed"><div><span class="ni">🌙</span><span>المحل مغلق الآن، تقدر تتصفح المنيو ونستقبل طلبك وقت الفتح</span></div></div>'
        : store.notice ? '<div class="notice"><div><span class="ni">📣</span><span>' + esc(store.notice) + '</span></div></div>' : '') +
      '<div class="bar"><div class="bar-in"><label class="search" id="srch"><span class="sr">ابحث في المنيو</span><span class="si">' + ICONS.search + '</span>' +
      '<input id="q" type="search" placeholder="ابحث عن صنف…" autocomplete="off" enterkeyhint="search"><button class="sx" type="button" aria-label="مسح البحث">✕</button></label>' +
      '<nav class="cats" id="cats" aria-label="الأقسام"></nav></div></div>' +
      (hint ? '<p class="hint">' + hint + '</p>' : '') +
      '<main id="list"></main>' +
      '<footer class="foot">' + (store.hours ? '<div class="addr">🕒 ' + esc(store.hours) + '</div>' : '') + ZQ.adminFootLink() + ZQ.footerHTML() + '</footer>' +
      '<div class="cartbar" id="cartbar"><button type="button" aria-label="عرض السلة"><span class="cnt" id="cb-n">0</span><span>عرض السلة</span><span class="tot" id="cb-t"></span></button></div>';
    if (!open || store.notice) { const b = $('.bar'); if (b) b.style.marginTop = '12px'; }
    $('#cartbar button').onclick = openCart;
    const q = $('#q');
    q.oninput = ZQ.debounce(() => { $('#srch').classList.toggle('has', !!q.value); renderList(q.value); }, 120);
    $('.sx').onclick = () => { q.value = ''; $('#srch').classList.remove('has'); renderList(''); q.focus(); };
    renderList('');
    updateCartBar();
    floatArrive();
  }

  function renderList(query) {
    const list = $('#list'), nav = $('#cats');
    const nq = norm(query).trim();
    const match = (p) => !nq || norm(p.name).includes(nq) || norm(p.desc).includes(nq);
    const secs = cats.map((c) => ({ c, items: prods.filter((p) => p.categoryId === c.id && match(p)) })).filter((s) => s.items.length);
    const orphans = prods.filter((p) => !cats.some((c) => c.id === p.categoryId) && match(p));
    if (orphans.length) secs.push({ c: { id: '_x', name: 'أخرى', icon: '✨' }, items: orphans });
    nav.innerHTML = secs.map((s, i) => '<button class="cat' + (i ? '' : ' on') + '" data-c="' + esc(s.c.id) + '" type="button"><span aria-hidden="true">' + esc(s.c.icon || '') + '</span>' + esc(s.c.name) + '</button>').join('');
    if (!prods.length) { list.innerHTML = '<div class="empty"><div class="ei">🧺</div><h3>المنيو قيد التجهيز</h3><p>نضيف الأصناف قريبًا، ارجع لنا بعد شوي</p></div>'; return; }
    if (!secs.length) { list.innerHTML = '<div class="empty"><div class="ei">🔍</div><h3>ما لقينا «' + esc(query) + '»</h3><p>جرّب كلمة أخرى أو تصفّح الأقسام</p><button class="btn soft" id="clr">عرض كل المنيو</button></div>'; $('#clr').onclick = () => $('.sx').click(); return; }
    list.innerHTML = secs.map((s) => '<section class="sec" id="s-' + esc(s.c.id) + '" data-c="' + esc(s.c.id) + '"><div class="sec-h"><span class="ic" aria-hidden="true">' + esc(s.c.icon || '🍽️') + '</span><h2>' + esc(s.c.name) + '</h2><span class="n">' + s.items.length + ' صنف</span></div>' +
      '<div class="grid">' + s.items.map(cardHTML).join('') + '</div></section>').join('');
    $$('.card', list).forEach((el) => {
      const p = prods.find((x) => x.id === el.dataset.id);
      el.onclick = (e) => { if (e.target.closest('.act')) return; openProduct(p); };
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProduct(p); } };
      bindAct(el, p);
    });
    $$('.cat', nav).forEach((b) => b.onclick = () => {
      const sec = $('#s-' + CSS.escape(b.dataset.c));
      spyLock = Date.now(); setActive(b.dataset.c);
      const y = sec.getBoundingClientRect().top + scrollY - $('.bar').offsetHeight + 4;
      scrollTo({ top: y, behavior: ZQ.reduceMotion() ? 'auto' : 'smooth' });
    });
    spy();
  }

  function actHTML(p) {
    const out = p.available === false, ask = !out && (p.needsReview || P.minPrice(p) === null);
    if (out || ask) return '';
    const n = inCart(p.id);
    if (!n) return '<button class="add" type="button" aria-label="أضف ' + esc(p.name) + '">+</button>';
    return '<div class="stepper" role="group" aria-label="كمية ' + esc(p.name) + ' في السلة">' +
      '<button class="add st-plus" type="button" aria-label="زيادة ' + esc(p.name) + '">+</button>' +
      '<span class="st-n">' + n + '</span>' +
      '<button class="st-dec" type="button" aria-label="إنقاص ' + esc(p.name) + '">−</button></div>';
  }
  function bindAct(el, p) {
    const add = $('.add', el);
    if (add) add.onclick = (e) => { e.stopPropagation(); if (isSimple(p)) addToCart(p, { qty: 1 }); else openProduct(p); };
    const dec = $('.st-dec', el);
    if (dec) dec.onclick = (e) => { e.stopPropagation(); decFromCart(p); };
  }
  function decFromCart(p) {
    for (let i = S.cart.length - 1; i >= 0; i--) {
      if (S.cart[i].productId === p.id) {
        if (S.cart[i].qty > 1) S.cart[i].qty--; else S.cart.splice(i, 1);
        break;
      }
    }
    saveCart(); updateCartBar(); refreshBadges();
  }

  function cardHTML(p) {
    const out = p.available === false, ask = !out && (p.needsReview || P.minPrice(p) === null);
    const b = [];
    if (out) b.push('<span class="bdg out">نفد</span>');
    else { P.badgesOf(p).forEach((x) => { if (x === 'popular') b.push('<span class="bdg pop">الأكثر طلبًا</span>'); else if (x === 'new') b.push('<span class="bdg new">جديد ✨</span>'); else b.push('<span class="bdg pop">' + esc(x) + '</span>'); }); }
    return '<div class="card' + (out ? ' out' : '') + (ask ? ' ask' : '') + '" role="button" tabindex="0" data-id="' + esc(p.id) + '" aria-label="' + esc(p.name) + '">' +
      prodImg(p, 'ph') + '<div class="badges">' + b.join('') + '</div></div>' +
      '<div class="bd"><h3>' + esc(p.name) + '</h3>' + (p.desc ? '<p class="ds">' + esc(p.desc) + '</p>' : '') +
      '<div class="ft"><div class="pr">' + priceHTML(p) + (p.calories ? '<div class="kcal">' + p.calories + ' سعرة</div>' : '') + '</div>' +
      '<span class="act">' + actHTML(p) + '</span></div></div></div>';
  }

  /* شريط الأقسام يتبع التمرير */
  let spyLock = 0, io;
  function setActive(id) {
    $$('.cat').forEach((b) => b.classList.toggle('on', b.dataset.c === id));
    const on = $('.cat.on'); if (on) { const nav = $('#cats'); nav.scrollTo({ left: on.offsetLeft - nav.clientWidth / 2 + on.clientWidth / 2, behavior: ZQ.reduceMotion() ? 'auto' : 'smooth' }); }
  }
  function spy() {
    if (io) io.disconnect();
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver((ents) => {
      if (Date.now() - spyLock < 900) return;
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.dataset.c);
    }, { rootMargin: '-150px 0px -55% 0px' });
    $$('.sec').forEach((s) => io.observe(s));
  }

  /* ───── نافذة المنتج ───── */
  function openProduct(p) {
    const out = p.available === false, ask = p.needsReview || P.minPrice(p) === null;
    const sel = { size: p.sizes && p.sizes.length ? p.sizes[0].name : '', addons: [], options: {}, qty: 1, note: '' };
    P.choiceGroups(p).forEach((g) => { if (g.choices.length) sel.options[g.name] = g.choices[0].name; });
    const paid = (p.addons || []).filter((a) => Number(a.price) > 0), free = (p.addons || []).filter((a) => !(Number(a.price) > 0));
    const addonRows = (list) => list.map((a) => '<label class="addon"><input type="checkbox" value="' + esc(a.name) + '"><span class="an">' + esc(a.name) + '</span><span class="ap">' + (Number(a.price) > 0 ? '+ ' + ZQ.money(a.price, store) : 'مجاني') + '</span></label>').join('');
    const html = '<div class="pd">' + prodImg(p, 'pd-ph') + '</div>' +
      '<h2>' + esc(p.name) + '</h2>' + (p.desc ? '<p class="ds">' + esc(p.desc) + '</p>' : '') + (p.calories ? '<span class="kcal">🔥 ' + p.calories + ' سعرة حرارية</span>' : '') +
      (p.sizes && p.sizes.length > 1 ? '<div class="grp"><div class="grp-h"><b>الحجم</b><small>مطلوب</small></div><div class="pills" data-g="size">' +
        p.sizes.map((s, i) => '<button type="button" class="pill" aria-pressed="' + (i ? 'false' : 'true') + '" data-v="' + esc(s.name) + '">' + esc(s.name) + ' <small>' + ZQ.money(s.price, store) + '</small></button>').join('') + '</div></div>' : '') +
      P.choiceGroups(p).map((g) => '<div class="grp"><div class="grp-h"><b>' + esc(g.name) + '</b><small>' + (g.required ? 'مطلوب' : 'اختر واحدًا') + '</small></div><div class="pills" data-opt="' + esc(g.name) + '">' +
        g.choices.map((c, i) => '<button type="button" class="pill" aria-pressed="' + (i ? 'false' : 'true') + '" data-v="' + esc(c.name) + '">' + esc(c.name) + (c.price > 0 ? ' <small>+ ' + ZQ.money(c.price, store) + '</small>' : '') + '</button>').join('') + '</div></div>').join('') +
      (paid.length ? '<div class="grp"><div class="grp-h"><b>إضافات</b><small>اختياري</small></div>' + addonRows(paid) + '</div>' : '') +
      (free.length ? '<div class="grp"><div class="grp-h"><b>تفضيلات</b><small>مجانية</small></div>' + addonRows(free) + '</div>' : '') +
      (out || ask ? '' : '<div class="grp"><label class="field"><span>ملاحظة على الصنف <small>(اختياري)</small></span><input class="inp" id="pnote" maxlength="120" placeholder="مثال: سكر خفيف"></label></div>') +
      '<div class="pd-foot">' + (out ? '<button class="btn ghost block" disabled>غير متوفر حاليًا</button>'
        : ask ? '<a class="btn wa block" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, 'السلام عليكم، كم سعر «' + p.name + '»؟') + '">' + ZQ.WA_ICON + ' اسأل عن السعر</a>'
          : '<div class="qty"><button type="button" data-q="-1" aria-label="إنقاص">−</button><span id="pq">1</span><button type="button" data-q="1" aria-label="زيادة">+</button></div><button class="btn primary" id="padd" type="button"><span>أضف للسلة</span><span id="pp"></span></button>') + '</div>';
    const sh = openSheetH(html, { label: p.name });
    const body = sh.body;
    const upd = () => { if (out || ask) return; const u = P.unitPrice(p, sel); $('#pp', body).innerHTML = u.ok ? ZQ.money(u.unit * sel.qty, store) : ''; $('#pq', body).textContent = sel.qty; };
    $$('[data-g="size"] .pill', body).forEach((b) => b.onclick = () => { $$('[data-g="size"] .pill', body).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); sel.size = b.dataset.v; upd(); });
    $$('[data-opt]', body).forEach((g) => $$('.pill', g).forEach((b) => b.onclick = () => { $$('.pill', g).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); sel.options[g.dataset.opt] = b.dataset.v; upd(); }));
    $$('.addon input', body).forEach((c) => c.onchange = () => { sel.addons = $$('.addon input:checked', body).map((x) => x.value); upd(); });
    $$('[data-q]', body).forEach((b) => b.onclick = () => { sel.qty = Math.max(1, Math.min(99, sel.qty + Number(b.dataset.q))); upd(); });
    const add = $('#padd', body);
    if (add) add.onclick = () => { sel.note = ($('#pnote', body).value || '').trim(); addToCart(p, sel); sh.close(); };
    upd();
  }

  function addToCart(p, sel) {
    if (store.isOpen === false) ZQ.toast('المحل مغلق الآن، نستقبل طلبك وقت الفتح');
    const line = { productId: p.id, size: sel.size || (p.sizes && p.sizes[0] ? p.sizes[0].name : ''), addons: (sel.addons || []).slice().sort(), options: Object.assign({}, sel.options || {}), qty: sel.qty || 1, note: sel.note || '' };
    const sig = (l) => JSON.stringify([l.productId, l.size, l.addons, l.options, l.note]);
    const ex = S.cart.find((l) => sig(l) === sig(line));
    if (ex) ex.qty = Math.min(99, ex.qty + line.qty); else S.cart.push(Object.assign({ id: ZQ.uid() }, line));
    saveCart(); updateCartBar(true); refreshBadges();
    ZQ.toast('أُضيف «' + p.name + '» للسلة', 'ok');
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* */ }
  }
  function refreshBadges() {
    $$('.card').forEach((el) => {
      const p = prods.find((x) => x.id === el.dataset.id), act = $('.act', el);
      if (!p || !act) return;
      act.innerHTML = actHTML(p);
      bindAct(el, p);
    });
  }
  function cartPriced() { return P.priceOrder(menu, { type: S.type, items: S.cart, coupon: couponInfo ? S.coupon : '' }, couponInfo); }
  function updateCartBar(bump) {
    const bar = $('#cartbar'); if (!bar) return;
    const pr = cartPriced();
    bar.classList.toggle('in', pr.count > 0);
    $('#cb-n').textContent = pr.count;
    $('#cb-t').innerHTML = ZQ.money(pr.subtotal, store);
    if (bump) { bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump'); }
  }

  /* ───── السلة والطلب ───── */
  function openCart() {
    sheet = openSheetH('<div class="cart" id="cart"></div>', { label: 'السلة', onClose: () => { sheet = null; } });
    renderCart();
  }
  function lineDesc(l, p) {
    const bits = [];
    if (l.size && p.sizes && p.sizes.length > 1) bits.push(l.size);
    Object.keys(l.options || {}).forEach((k) => bits.push(l.options[k]));
    if (l.addons.length) bits.push('+ ' + l.addons.join('، '));
    return bits.join(' • ') + (l.note ? '<br>✏️ ' + esc(l.note) : '');
  }
  function renderCart() {
    if (!sheet) return;
    const box = $('#cart', sheet.body);
    const scroll = sheet.el.querySelector('.sheet').scrollTop;
    const pr = cartPriced();
    if (!S.cart.length) {
      box.innerHTML = '<h2>السلة</h2><div class="empty"><div class="ei">🛒</div><h3>سلتك فاضية</h3><p>اختر من المنيو وأضف اللي يعجبك</p><button class="btn primary" id="cgo">تصفّح المنيو</button></div>';
      $('#cgo', box).onclick = () => sheet.close(); return;
    }
    const types = P.enabledTypes(store);
    const pays = P.enabledPayments(store);
    const T = P.ORDER_TYPES;
    let h = '<h2>السلة <small style="font-size:14px;color:var(--muted);font-weight:600">(' + pr.count + ')</small></h2>';
    h += S.cart.map((l) => {
      const p = prods.find((x) => x.id === l.productId) || {};
      const pl = pr.lines.find((x) => x.productId === l.productId && x.size === (l.size || x.size) && x.qty === l.qty) || {};
      const u = P.unitPrice(p, l);
      return '<div class="ln" data-l="' + l.id + '"><div class="lt">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" onerror="this.remove()">' : esc(p.emoji || '🍽️')) + '</div>' +
        '<div class="li"><b>' + esc(p.name || '') + '</b><small>' + lineDesc(l, p) + '</small><button class="del" type="button" data-del>حذف</button></div>' +
        '<div class="lr"><span class="lp">' + (u.ok ? ZQ.money(u.unit * l.qty, store) : '') + '</span><div class="qty sm"><button type="button" data-d="-1" aria-label="إنقاص">−</button><span>' + l.qty + '</span><button type="button" data-d="1" aria-label="زيادة">+</button></div></div></div>';
      void pl;
    }).join('');
    // نوع الطلب
    if (!types.length) h += '<div class="closed-note">لم يُفعّل المحل أي نوع للطلب بعد</div>';
    else {
      h += '<div class="blk"><h3>نوع الطلب</h3>';
      if (types.length > 1 && !S.tableFromUrl) h += '<div class="seg" role="group" aria-label="نوع الطلب">' + types.map((t) => '<button type="button" data-t="' + t + '" aria-pressed="' + (S.type === t) + '">' + T[t].icon + ' ' + T[t].label + '</button>').join('') + '</div>';
      else h += '<div class="pill on" style="margin-bottom:12px">' + T[S.type].icon + ' ' + T[S.type].label + (S.type === 'tables' && S.table ? ' — طاولة ' + S.table : '') + '</div>';
      h += fieldsHTML() + '</div>';
      if (P.ASK_PAYMENT[S.type] && pays.length) {
        h += '<div class="blk"><h3>طريقة الدفع <small style="color:var(--muted);font-weight:500;font-size:12px">' + (S.type === 'delivery' ? 'عند الاستلام' : 'عند التسليم') + '</small></h3><div class="pills" data-pay>' +
          pays.map((k) => '<button type="button" class="pill" aria-pressed="' + (S.payment === k) + '" data-v="' + k + '">' + P.PAYMENT[k] + '</button>').join('') + '</div></div>';
      }
    }
    if (store.hasCoupons) {
      h += '<div class="blk"><h3>كود الخصم</h3><div class="coupon"><input class="inp" id="cpn" placeholder="أدخل الكود" value="' + esc(S.coupon) + '" maxlength="30" autocomplete="off"><button class="btn ghost" type="button" id="cpb">' + (couponInfo ? 'إزالة' : 'تطبيق') + '</button></div>' +
        (couponInfo && pr.coupon ? '<div class="okline">✓ تم تطبيق ' + esc(couponInfo.code) + '</div>' : couponInfo && pr.couponError ? '<div class="errs"><div>' + esc(pr.couponError) + '</div></div>' : '') + '</div>';
    }
    h += '<div class="blk"><label class="field"><span>ملاحظة للطلب <small>(اختياري)</small></span><textarea class="inp" id="onote" maxlength="200" rows="2" placeholder="أي تفاصيل تحب نعرفها">' + esc(S.note) + '</textarea></label></div>';
    h += '<div class="sum"><div><span>المجموع</span><span>' + ZQ.money(pr.subtotal, store) + '</span></div>' +
      (pr.discount ? '<div class="disc"><span>الخصم</span><span>−' + ZQ.money(pr.discount, store) + '</span></div>' : '') +
      (S.type === 'delivery' ? '<div><span>التوصيل</span><span>' + (pr.deliveryFee ? ZQ.money(pr.deliveryFee, store) : 'مجاني') + '</span></div>' : '') +
      (pr.vat ? '<div><span>ضريبة القيمة المضافة ' + pr.vatRate + '%</span><span>' + ZQ.money(pr.vat, store) + '</span></div>' : '') +
      '<div class="tot"><span>الإجمالي</span><span>' + ZQ.money(pr.total, store) + '</span></div>' +
      (pr.pricesIncludeVat ? '<div class="vatn">الأسعار شاملة الضريبة ' + pr.vatRate + '% (' + ZQ.money(pr.vatAmount, store) + ')</div>' : '') + '</div>';
    if (S.type === 'delivery' && Number(store.minOrder) && pr.subtotal < Number(store.minOrder)) h += '<div class="closed-note">الحد الأدنى لطلب التوصيل ' + ZQ.moneyText(store.minOrder, store) + '</div>';
    h += '<div id="errs"></div>';
    const open = store.isOpen !== false;
    h += '<div class="sticky-cta">' + (open ? '<button class="btn primary block" id="send" type="button"' + (types.length ? '' : ' disabled') + '><span>' + (S.type ? T[S.type].cta : 'أرسل الطلب') + '</span><span>•</span><span>' + ZQ.money(pr.total, store) + '</span></button>'
      : '<div class="closed-note" style="margin:0">المحل مغلق الآن، لا يمكن إرسال الطلب</div>') + '</div>';
    box.innerHTML = h;
    sheet.el.querySelector('.sheet').scrollTop = scroll;
    bindCart(box);
  }

  function fieldsHTML() {
    const c = S.customer, t = S.type;
    const f = (id, label, val, attrs) => '<label class="field"><span>' + label + '</span><input class="inp" id="' + id + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
    let h = '';
    if (t === 'tables') {
      h += f('ftable', 'رقم الطاولة', S.table || '', 'inputmode="numeric" pattern="[0-9]*" maxlength="3"' + (S.tableFromUrl ? ' readonly' : '') + ' placeholder="مثال: 5"');
      h += f('fname', 'الاسم <small>(اختياري)</small>', c.name, 'maxlength="40" autocomplete="name"');
      return h;
    }
    h += f('fname', 'الاسم', c.name, 'maxlength="40" autocomplete="name" placeholder="اسمك الكريم"');
    if (t === 'delivery' || t === 'pickup' || t === 'curbside') h += f('fphone', 'رقم الجوال', c.phone, 'type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="05xxxxxxxx" dir="ltr" style="text-align:right"');
    if (t === 'delivery') {
      h += '<label class="field"><span>عنوان التوصيل</span><textarea class="inp" id="faddr" maxlength="200" rows="2" placeholder="الحي، الشارع، رقم المنزل، علامة مميزة">' + esc(c.address) + '</textarea></label>';
      if (Number(store.deliveryFee)) h += '<div class="hint" style="padding:0;margin:-4px 0 6px">رسوم التوصيل ' + ZQ.moneyText(store.deliveryFee, store) + '</div>';
    }
    if (t === 'curbside') {
      const car = S.car;
      const known = BRANDS.some((b) => b[0] === car.brand);
      const knownC = COLORS.some((x) => x[0] === car.color);
      h += '<div class="field"><span>شركة السيارة</span><input class="inp" id="bq" placeholder="ابحث: تويوتا، Kia…" autocomplete="off" style="margin-bottom:8px"><div class="brands" id="brands">' +
        BRANDS.map((b) => '<button type="button" class="pill" data-b="' + esc(b[0]) + '" data-s="' + esc(norm(b[0] + ' ' + b[1])) + '" aria-pressed="' + (car.brand === b[0]) + '">' + esc(b[0]) + ' <small>' + esc(b[1]) + '</small></button>').join('') +
        '<button type="button" class="pill" data-b="_other" aria-pressed="' + (!!car.brand && !known) + '">أخرى…</button></div>' +
        '<input class="inp" id="bother" placeholder="اكتب اسم الشركة" maxlength="30" value="' + esc(!known ? car.brand : '') + '" style="margin-top:8px;' + (car.brand && !known ? '' : 'display:none') + '"></div>';
      h += '<div class="field"><span>لون السيارة</span><div class="colors" id="ccol">' + COLORS.map((x) => '<button type="button" class="pill" data-c="' + x[0] + '" aria-pressed="' + (car.color === x[0]) + '"><span class="sw" style="background:' + x[1] + '"></span>' + x[0] + '</button>').join('') +
        '<button type="button" class="pill" data-c="_other" aria-pressed="' + (!!car.color && !knownC) + '">🎨 لون آخر</button></div>' +
        '<input class="inp" id="cother" placeholder="اكتب اللون" maxlength="30" value="' + esc(!knownC ? car.color : '') + '" style="margin-top:8px;' + (car.color && !knownC ? '' : 'display:none') + '"></div>';
      h += f('fplate', 'رقم اللوحة <small>(اختياري)</small>', car.plate, 'maxlength="12" placeholder="مثال: أ ب ج 1234"');
      if (store.curbsideNote) h += '<div class="hint" style="padding:0">🚗 ' + esc(store.curbsideNote) + '</div>';
    }
    return h;
  }

  function bindCart(box) {
    $$('.ln', box).forEach((row) => {
      const l = S.cart.find((x) => x.id === row.dataset.l);
      $$('[data-d]', row).forEach((b) => b.onclick = () => { l.qty += Number(b.dataset.d); if (l.qty < 1) S.cart = S.cart.filter((x) => x !== l); l.qty = Math.min(99, l.qty); changed(); });
      $('[data-del]', row).onclick = () => { S.cart = S.cart.filter((x) => x !== l); changed(); };
    });
    $$('[data-t]', box).forEach((b) => b.onclick = () => { S.type = b.dataset.t; saveCart(); renderCart(); updateCartBar(); });
    $$('[data-pay] .pill', box).forEach((b) => b.onclick = () => { S.payment = b.dataset.v; renderCart(); });
    const bind = (id, fn) => { const el = $('#' + id, box); if (el) el.oninput = () => fn(el.value); };
    bind('fname', (v) => { S.customer.name = v; });
    bind('fphone', (v) => { S.customer.phone = v; });
    bind('faddr', (v) => { S.customer.address = v; });
    bind('ftable', (v) => { S.table = parseInt(v, 10) || null; });
    bind('fplate', (v) => { S.car.plate = v; });
    bind('onote', (v) => { S.note = v; });
    bind('bother', (v) => { S.car.brand = v.trim(); });
    bind('cother', (v) => { S.car.color = v.trim(); });
    const bq = $('#bq', box);
    if (bq) bq.oninput = () => { const q = norm(bq.value); $$('#brands [data-s]', box).forEach((b) => { b.style.display = !q || b.dataset.s.includes(q) ? '' : 'none'; }); };
    $$('#brands .pill', box).forEach((b) => b.onclick = () => {
      $$('#brands .pill', box).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true');
      const o = $('#bother', box);
      if (b.dataset.b === '_other') { o.style.display = ''; o.focus(); S.car.brand = o.value.trim(); } else { o.style.display = 'none'; S.car.brand = b.dataset.b; }
    });
    $$('#ccol .pill', box).forEach((b) => b.onclick = () => {
      $$('#ccol .pill', box).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true');
      const o = $('#cother', box);
      if (b.dataset.c === '_other') { o.style.display = ''; o.focus(); S.car.color = o.value.trim(); } else { o.style.display = 'none'; S.car.color = b.dataset.c; }
    });
    const cpb = $('#cpb', box);
    if (cpb) cpb.onclick = async () => {
      if (couponInfo) { couponInfo = null; S.coupon = ''; renderCart(); updateCartBar(); return; }
      const code = $('#cpn', box).value.trim().toUpperCase();
      if (!code) return ZQ.toast('اكتب الكود أولًا', 'err');
      cpb.disabled = true; cpb.innerHTML = '<span class="spin"></span>';
      try { couponInfo = await ZQ.api.coupon(code); S.coupon = code; ZQ.toast('تم تطبيق كود الخصم', 'ok'); }
      catch (e) { couponInfo = null; S.coupon = ''; ZQ.toast(e.message, 'err'); }
      renderCart(); updateCartBar();
    };
    const send = $('#send', box);
    if (send) send.onclick = submit;
  }
  function changed() { saveCart(); renderCart(); updateCartBar(); refreshBadges(); }

  function buildOrder() {
    const o = { type: S.type, items: S.cart.map((l) => ({ productId: l.productId, size: l.size, addons: l.addons, options: l.options, qty: l.qty, note: l.note })), note: S.note, coupon: couponInfo ? S.coupon : '' };
    o.customer = { name: S.customer.name, phone: S.customer.phone, address: S.type === 'delivery' ? S.customer.address : '' };
    if (S.type === 'tables') o.table = S.table;
    if (S.type === 'curbside') o.car = { brand: S.car.brand, color: S.car.color, plate: S.car.plate };
    if (P.ASK_PAYMENT[S.type]) o.payment = S.payment;
    return o;
  }
  function showErrs(list) {
    const e = $('#errs', sheet.body);
    e.innerHTML = list.length ? '<div class="errs" role="alert">' + list.map((x) => '<div>' + esc(x) + '</div>').join('') + '</div>' : '';
    if (list.length) e.scrollIntoView({ block: 'center', behavior: ZQ.reduceMotion() ? 'auto' : 'smooth' });
  }
  async function submit() {
    const order = buildOrder();
    const v = P.validateOrder(menu, order, { couponInfo });
    if (!v.ok) return showErrs(v.errors);
    showErrs([]);
    const btn = $('#send', sheet.body);
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span><span>جارٍ إرسال الطلب…</span>';
    try {
      const res = await ZQ.api.createOrder(order);
      LS.set('zq_customer', { customer: { name: S.customer.name, phone: S.customer.phone, address: S.customer.address }, car: S.car, payment: S.payment });
      const last = { key: res.key, secret: res.secret, no: res.no, type: S.type, ts: Date.now(), arrived: false };
      if (S.type === 'curbside') LS.set('zq_last_order', last);
      S.cart = []; S.note = ''; couponInfo = null; S.coupon = ''; saveCart(); updateCartBar(); refreshBadges();
      renderDone(res, last, order);
    } catch (e) {
      btn.disabled = false; renderCart();
      showErrs((e.data && e.data.errors) || [e.message || 'تعذّر إرسال الطلب، حاول مرة أخرى']);
    }
  }

  function renderDone(res, last, order) {
    const box = $('#cart', sheet.body);
    const curb = last.type === 'curbside';
    const inv = window.ZQInvoice ? ZQInvoice.settings(store) : { enabled: false };
    const meta = { no: res.no, ts: last.ts };
    const canShare = inv.enabled && order && res.priced && ZQInvoice.canShare(store, order, res.priced, meta);
    box.innerHTML = '<div class="done"><div class="ok-ic">' + ICONS.check + '</div><h2>تم استلام طلبك</h2><div class="no">#' + res.no + '</div>' +
      '<p>الإجمالي ' + ZQ.moneyText(res.total, store) + '. أرسل الطلب على واتساب المحل ليصلهم بالتفاصيل والفاتورة كاملة.</p>' +
      '<a class="btn wa block" id="wa" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, res.whatsappText) + '">' + ZQ.WA_ICON + ' أرسل الطلب والفاتورة على واتساب</a>' +
      (inv.enabled ? '<button class="btn ghost block" id="invpr" type="button">🖨️ طباعة الفاتورة (' + inv.thermalWidth + 'mm)</button>' +
        '<button class="btn ghost block" id="invpv" type="button">👁️ معاينة الفاتورة</button><div id="invbox" style="margin-top:10px"></div>' +
        '<button class="btn ghost block" id="invdl" type="button">🧾 تحميل الفاتورة</button>' +
        (canShare ? '<button class="btn ghost block" id="invsh" type="button">📤 مشاركة ملف الفاتورة (واتساب)</button>' : '') +
        '<p class="inv-note" id="invnote"></p>' : '') +
      (curb ? '<div class="arrive" id="arr"><p>🚗 إذا وصلت عند المحل اضغط الزر ونطلع لك الطلب</p><button class="btn primary block" id="iam" type="button">وصلت 🚗</button></div>' : '') +
      '<button class="btn ghost block" id="again" type="button">طلب جديد</button></div>';
    if (inv.enabled && order && res.priced) {
      $('#invpr', box).onclick = () => ZQInvoice.print(store, order, res.priced, meta);
      $('#invpv', box).onclick = () => { const b = $('#invbox', box); b.innerHTML = b.innerHTML ? '' : ZQInvoice.previewHTML(store, order, res.priced, meta); };
      $('#invdl', box).onclick = () => { try { ZQInvoice.download(store, order, res.priced, meta); } catch (e) { ZQ.toast('تعذّر تحميل الفاتورة', 'err'); } };
      if (canShare) $('#invsh', box).onclick = async () => { try { await ZQInvoice.share(store, order, res.priced, meta); } catch (e) { if (e && e.name !== 'AbortError') ZQ.toast('تعذّرت المشاركة، حمّل الفاتورة وأرفقها يدويًا', 'err'); } };
      if (inv.autoDownload) {
        /* تحميل تلقائي بعد اعتماد الطلب، دون حجب إرسال الواتساب */
        setTimeout(() => {
          try { ZQInvoice.download(store, order, res.priced, meta); const n = $('#invnote', box); if (n) n.textContent = 'حُمّلت فاتورتك تلقائيًا، وزر التحميل فوق إن احتجتها مرة أخرى.'; }
          catch (e) { const n = $('#invnote', box); if (n) n.textContent = 'اضغط «تحميل الفاتورة» لحفظ فاتورتك.'; }
        }, 600);
      }
    }
    $('#again', box).onclick = () => sheet.close();
    if (curb) $('#iam', box).onclick = (e) => sendArrived(e.currentTarget, $('#arr', box));
  }
  async function sendArrived(btn, wrap) {
    const last = LS.get('zq_last_order', null); if (!last) return;
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    try {
      await ZQ.api.arrived(last.key, last.secret);
      last.arrived = true; LS.set('zq_last_order', last);
      if (wrap) wrap.innerHTML = '<p class="arrived-ok">✓ وصلهم تنبيه وصولك، الطلب في الطريق إليك</p><a class="btn wa block" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, 'وصلت 🚗 طلب رقم #' + last.no + (S.car.brand ? ' — ' + S.car.brand + ' ' + S.car.color : '')) + '">' + ZQ.WA_ICON + ' بلّغهم على واتساب أيضًا</a>';
      ZQ.toast('تم تبليغ المحل بوصولك', 'ok');
      floatArrive();
    } catch (e) { btn.disabled = false; btn.textContent = 'وصلت 🚗'; ZQ.toast(e.message, 'err'); }
  }
  function floatArrive() {
    const old = $('.float-arrive'); if (old) old.remove();
    const last = LS.get('zq_last_order', null);
    if (!last || last.arrived || Date.now() - last.ts > 3 * 3600000) return;
    const d = document.createElement('div'); d.className = 'float-arrive';
    d.innerHTML = '<button class="btn primary" type="button">وصلت 🚗 <small style="opacity:.8">#' + last.no + '</small></button>';
    document.body.appendChild(d);
    $('button', d).onclick = (e) => sendArrived(e.currentTarget, null);
  }

  /* لوحات منزلقة تُغلق بزر الرجوع في الجوال */
  function openSheetH(html, opts) {
    opts = opts || {};
    let viaPop = false;
    const onClose = opts.onClose;
    opts.onClose = () => { if (!viaPop && history.state && history.state.zqs) history.back(); onClose && onClose(); };
    const s = ZQ.openSheet(html, opts);
    history.pushState({ zqs: 1 }, '');
    s.el._pop = () => { viaPop = true; s.close(); };
    return s;
  }
  addEventListener('popstate', () => { const all = $$('.sheet-wrap'); const top = all[all.length - 1]; if (top && top._pop && !top._closed) top._pop(); });

  boot();
})();
