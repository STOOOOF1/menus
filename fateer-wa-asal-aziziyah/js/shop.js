/* ZARRAQAI — واجهة الزبون */
(function () {
  'use strict';
  const { $, $$, esc, LS, P } = ZQ;
  const t = (k, v) => ZQ.t(k, v);
  const L = (o, f) => ZQ.loc(o, f);
  const COLOR_L = { 'أبيض': ['White', 'سفید'], 'أسود': ['Black', 'کالا'], 'فضي': ['Silver', 'چاندی'], 'رمادي': ['Gray', 'سرمئی'], 'أحمر': ['Red', 'سرخ'], 'أزرق': ['Blue', 'نیلا'], 'كحلي': ['Navy', 'گہرا نیلا'], 'بيج': ['Beige', 'بیج'], 'بني': ['Brown', 'بھورا'], 'أخضر': ['Green', 'سبز'], 'ذهبي': ['Gold', 'سنہری'], 'برتقالي': ['Orange', 'نارنجی'] };
  const colorName = (ar) => ZQ.lang === 'ar' ? ar : (COLOR_L[ar] ? COLOR_L[ar][ZQ.lang === 'en' ? 0 : 1] : ar);
  const brandName = (b) => ZQ.lang === 'en' ? b[1] : ZQ.lang === 'ur' ? (b[2] || b[1]) : b[0];
  const brandSub = (b) => ZQ.lang === 'en' ? b[0] : b[1];
  const app = $('#app');
  const qs = new URLSearchParams(location.search);
  let menu, store, cats = [], prods = [], couponInfo = null, sheet = null;
  let cartKey = 'zq_cart';
  const S = { cart: [], type: null, table: null, tableLabel: '', tableConfirmed: false, customer: { name: '', phone: '', address: '' }, car: { brand: '', model: '', color: '', plate: '' }, payment: null, coupon: '', note: '' };

  /* ماركات شبكة الاستلام: [عربي (القيمة المحفوظة)، إنجليزي، أردي] — بلا شعارات تجارية، أيقونة سيارة عامة */
  const BRANDS = [['تويوتا', 'Toyota', 'ٹویوٹا'], ['هيونداي', 'Hyundai', 'ہیونڈائی'], ['نيسان', 'Nissan', 'نسان'], ['كيا', 'Kia', 'کیا'],
    ['فورد', 'Ford', 'فورڈ'], ['شيفروليه', 'Chevrolet', 'شیورلے'], ['لكزس', 'Lexus', 'لیکسس'], ['مرسيدس', 'Mercedes', 'مرسڈیز'],
    ['جي إم سي', 'GMC', 'جی ایم سی'], ['هوندا', 'Honda', 'ہونڈا'], ['إيسوزو', 'Isuzu', 'اسوزو'], ['بي إم دبليو', 'BMW', 'بی ایم ڈبلیو'],
    ['دودج', 'Dodge', 'ڈوج'], ['مازدا', 'Mazda', 'مازڈا'], ['شانجان', 'Changan', 'چانگان'], ['ميتسوبيشي', 'Mitsubishi', 'مٹسوبشی'],
    ['لاند روفر', 'Land Rover', 'لینڈ روور'], ['جيتور', 'Jetour', 'جیٹور'], ['جيلي', 'Geely', 'جیلی'], ['جيب', 'Jeep', 'جیپ'],
    ['إم جي', 'MG', 'ایم جی'], ['سوزوكي', 'Suzuki', 'سوزوکی'], ['هافال', 'Haval', 'حوال'], ['لوسيد', 'Lucid', 'لوسڈ'], ['سير', 'Ceer', 'سیر']];
  const CAR_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.2 11l1.5-4A2 2 0 0 1 8.6 5.6h6.8a2 2 0 0 1 1.9 1.4L18.8 11"/><path d="M3.5 11h17a.5.5 0 0 1 .5.5V16h-2.4M3 11.5V16h2.4M5.4 16h13.2"/><circle cx="7.2" cy="16.6" r="1.9"/><circle cx="16.8" cy="16.6" r="1.9"/><path d="M9.1 16.6h5.8"/></svg>';
  const PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const COLORS = [['أبيض', '#FFFFFF'], ['أسود', '#151515'], ['فضي', '#C9CDD2'], ['رمادي', '#7D838A'], ['أحمر', '#C62828'], ['أزرق', '#1E63C9'], ['كحلي', '#1C2D4F'],
    ['بيج', '#D9C7A5'], ['بني', '#6D4C33'], ['أخضر', '#2E7D32'], ['ذهبي', '#C8A23C'], ['برتقالي', '#E8711A']];
  const typeHint = (k) => t('hint_' + k);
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
      if (!menu || typeof menu !== 'object') throw new Error('bad menu');
      if (ZQ.api.mode === 'preview') document.body.classList.add('has-pv');
      store = (menu.store && typeof menu.store === 'object') ? menu.store : {};
      ZQ.initLang(store);
      ZQ.applyStore(store);
      document.title = (L(store, 'name') || t('menu')) + ' | ' + t('menu');
      cats = (Array.isArray(menu.categories) ? menu.categories : []).filter((c) => c && typeof c === 'object' && !c.hidden).sort((a, b) => (a.order || 0) - (b.order || 0));
      prods = (Array.isArray(menu.products) ? menu.products : []).filter((p) => p && typeof p === 'object' && !p.hidden).sort((a, b) => (a.order || 0) - (b.order || 0));
      cartKey = 'zq_cart_' + encodeURIComponent(store.name || 'x').slice(0, 40);
      /* بيانات محفوظة من إصدار سابق قد تكون فاسدة الشكل: تجاهلها بدل إيقاف المنيو */
      const savedRaw = LS.get(cartKey, {});
      const saved = (savedRaw && typeof savedRaw === 'object' && !Array.isArray(savedRaw)) ? savedRaw : {};
      S.cart = (Array.isArray(saved.cart) ? saved.cart : []).filter((l) => l && typeof l === 'object' && P.isOrderable(prods.find((p) => p.id === l.productId)));
      const custRaw = LS.get('zq_customer', {});
      const cust = (custRaw && typeof custRaw === 'object' && !Array.isArray(custRaw)) ? custRaw : {};
      if (cust.customer && typeof cust.customer === 'object') Object.assign(S.customer, cust.customer);
      if (cust.car && typeof cust.car === 'object') S.car = P.sanitizeCar(cust.car); /* يطبّع «شفروليه» القديمة ويكمل model الغائب */
      const types = P.enabledTypes(store);
      const tableNo = parseInt(qs.get('table'), 10);
      /* رابط QR الطاولة يثبّت الطلب محليًا على طاولته: الرقم من الرابط ولا يغيّره الزبون */
      if (tableNo > 0 && store.orderTypes && store.orderTypes.tables && P.validTableNo(store, tableNo)) {
        S.type = 'tables'; S.table = tableNo; S.tableLabel = P.tableName(store, tableNo); S.tableFromUrl = true;
        try { S.tableConfirmed = sessionStorage.getItem('zq:' + ZQ.scope + ':table_ok_' + tableNo) === '1'; } catch (e) { /* */ }
      }
      else if (store.orderTypes && store.orderTypes.dinein && tableNo > 0) { S.type = 'dinein'; }
      else S.type = types.indexOf(saved.type) > -1 ? saved.type : types[0] || null;
      const pays = P.enabledPayments(store);
      S.payment = pays.indexOf(cust.payment) > -1 ? cust.payment : (pays.length === 1 ? pays[0] : null);
      render();
    } catch (e) { return renderError(e); }
  }

  function renderError(e) {
    app.innerHTML = '<div class="empty" style="padding-top:90px"><div class="ei">📡</div><h3>' + esc(t('loadFail')) + '</h3><p>' + esc(e && e.message ? e.message : t('checkConn')) +
      '</p><button class="btn primary" id="retry">' + esc(t('retry')) + '</button></div><footer class="foot">' + ZQ.adminFootLink() + ZQ.footerHTML() + '</footer>';
    $('#retry').onclick = () => location.reload();
  }

  const saveCart = () => LS.set(cartKey, { cart: S.cart, type: S.type });
  const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const prodImg = (p, cls) => '<div class="' + cls + '"><div class="em" aria-hidden="true">' + esc(p.emoji || '🍽️') + '</div>' +
    (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(L(p, 'name')) + '" loading="lazy" decoding="async" onload="this.classList.add(\'ld\')" onerror="this.remove()">' : '');
  function priceHTML(p) {
    const mp = P.minPrice(p);
    if (p.needsReview || mp === null) return '<span class="price ask">' + esc(t('askPrice')) + '</span>';
    const from = Array.isArray(p.sizes) && p.sizes.length > 1 ? '<span class="from">' + esc(t('startsFrom')) + '</span>' : '';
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
    if (S.type === 'tables' && S.table) hint = esc(t('yourTableOrder')) + ' <span class="tablebadge">🍽️ ' + esc(t('table')) + ' ' + esc(P.tableDisplay(store, S.table)) + '</span>';
    else if (types.length) hint = esc(t('available')) + types.map((k) => esc(typeHint(k))).join(ZQ.lang === 'en' ? ', ' : '، ');
    app.innerHTML =
      '<header class="hero"><div class="hero-in"><div class="logo">' + logo + '</div><div><h1>' + esc(L(store, 'name') || t('menu')) + '</h1>' +
      (L(store, 'tagline') ? '<p class="tag">' + esc(L(store, 'tagline')) + '</p>' : '') + '</div></div>' +
      (ZQ.langSwitchHTML(store) ? '<div class="langrow">' + ZQ.langSwitchHTML(store) + '</div>' : '') +
      '<div class="hero-meta"><span class="chip ' + (open ? '' : 'closed') + '"' + (store.hours ? ' title="' + esc(store.hours) + '"' : '') + '><span class="dot"></span>' + (open ? t('openNow') : t('closedNow')) + '</span>' +
      (store.location ? '<a class="chip" href="' + esc(store.location) + '" target="_blank" rel="noopener">' + ICONS.pin + esc(t('ourLocation')) + '</a>' : '') +
      (wa.length >= 9 ? '<a class="chip" href="' + ZQ.waLink(wa, t('hello')) + '" target="_blank" rel="noopener">' + ZQ.WA_ICON + esc(t('whatsapp')) + '</a>' : '') +
      (store.hours ? '<span class="chip">🕒 ' + esc(store.hours) + '</span>' : '') + '</div></header>' +
      (!open ? '<div class="notice closed"><div><span class="ni">🌙</span><span>' + esc(t('closedNotice')) + '</span></div></div>'
        : store.notice ? '<div class="notice"><div><span class="ni">📣</span><span>' + esc(L(store, 'notice')) + '</span></div></div>' : '') +
      '<div class="bar"><div class="bar-in"><label class="search" id="srch"><span class="sr">' + esc(t('searchMenu')) + '</span><span class="si">' + ICONS.search + '</span>' +
      '<input id="q" type="search" placeholder="' + esc(t('searchPh')) + '" autocomplete="off" enterkeyhint="search"><button class="sx" type="button" aria-label="' + esc(t('clearSearch')) + '">✕</button></label>' +
      '<nav class="cats" id="cats" aria-label="' + esc(t('categories')) + '"></nav></div></div>' +
      (hint ? '<p class="hint">' + hint + '</p>' : '') + (S.tableFromUrl ? tableBarHTML() : '') +
      '<main id="list"></main>' +
      '<footer class="foot">' + (store.hours ? '<div class="addr">🕒 ' + esc(store.hours) + '</div>' : '') + ZQ.langSwitchHTML(store) + ZQ.adminFootLink() + ZQ.footerHTML() + '</footer>' +
      '<div class="cartbar" id="cartbar"><button type="button" aria-label="' + esc(t('viewCart')) + '"><span class="cnt" id="cb-n">0</span><span>' + esc(t('viewCart')) + '</span><span class="tot" id="cb-t"></span></button></div>';
    if (!open || store.notice) { const b = $('.bar'); if (b) b.style.marginTop = '12px'; }
    $('#cartbar button').onclick = openCart;
    ZQ.bindLangSwitch(app, store, () => {
      document.title = (L(store, 'name') || t('menu')) + ' | ' + t('menu');
      const pv = $('#pv-bar'); if (pv && pv._refresh) pv._refresh();
      render();
    });
    const q = $('#q');
    q.oninput = ZQ.debounce(() => { $('#srch').classList.toggle('has', !!q.value); renderList(q.value); }, 120);
    $('.sx').onclick = () => { q.value = ''; $('#srch').classList.remove('has'); renderList(''); q.focus(); };
    renderList('');
    updateCartBar();
    bindTableBar(app);
    floatArrive();
  }

  /* شريط الطاولة: تأكيد الرقم قبل الطلب + نادل/حساب. الرقم مثبت من QR ولا يُعدَّل. */
  function tableBarHTML() {
    const disp = P.tableDisplay(store, S.table);
    return '<div class="tablebar" id="tablebar">' +
      (S.tableConfirmed
        ? '<div class="tb-ok">🍽️ ' + esc(t('table')) + ' ' + esc(disp) + '</div>'
        : '<div class="tb-q"><b>' + esc(t('tableConfirmQ', { table: disp })) + '</b>' +
          '<span class="tb-btns"><button class="btn primary sm" type="button" id="tb-yes">' + esc(t('tableConfirmYes')) + '</button>' +
          '<button class="btn ghost sm" type="button" id="tb-no">' + esc(t('tableNotMine')) + '</button></span></div>') +
      '<div class="tb-svc"><button class="btn soft" type="button" data-svc="waiter">🔔 ' + esc(t('callWaiter')) + '</button>' +
      '<button class="btn soft" type="button" data-svc="bill">🧾 ' + esc(t('askBill')) + '</button></div></div>';
  }
  function setTableConfirmed() {
    S.tableConfirmed = true;
    try { sessionStorage.setItem('zq:' + ZQ.scope + ':table_ok_' + S.table, '1'); } catch (e) { /* */ }
  }
  async function confirmTable() {
    if (S.tableConfirmed) return true;
    const ok = await ZQ.ask(t('tableConfirmQ', { table: P.tableDisplay(store, S.table) }),
      { yes: t('tableConfirmYes'), no: t('tableNotMine'), icon: '🍽️' });
    if (ok) { setTableConfirmed(); render(); return true; }
    ZQ.toast(t('tableNotMineNote'), 'err');
    return false;
  }
  function bindTableBar(root) {
    const yes = $('#tb-yes', root), no = $('#tb-no', root);
    if (yes) yes.onclick = () => { setTableConfirmed(); render(); };
    if (no) no.onclick = () => ZQ.toast(t('tableNotMineNote'), 'err');
    $$('[data-svc]', root).forEach((b) => b.onclick = () => serviceRequest(b.dataset.svc, b));
  }
  async function serviceRequest(kind, btn) {
    if (!(await confirmTable())) return;
    if (btn) { btn.disabled = true; }
    try {
      const res = await ZQ.api.serviceRequest({ kind, table: S.table, lang: ZQ.lang });
      const disp = P.tableDisplay(store, S.table);
      const waText = res.whatsappText || P.serviceWhatsappText(store, { kind, table: S.table, tableLabel: S.tableLabel, lang: ZQ.lang });
      const sh = ZQ.openSheet('<div class="done"><div class="ok-ic">' + ICONS.check + '</div><h2>' +
        esc(t(kind === 'bill' ? 'billSent' : 'waiterSent', { table: disp })) + '</h2>' +
        '<a class="btn wa block" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, waText) + '">' + ZQ.WA_ICON + ' ' + esc(t('tellWaToo')) + '</a>' +
        '<button class="btn ghost block" type="button" id="svc-ok">' + esc(t('confirm')) + '</button></div>', { cls: 'small' });
      $('#svc-ok', sh.body).onclick = () => sh.close();
    } catch (e) { ZQ.toast(e.message || t('checkConn'), 'err'); }
    if (btn) btn.disabled = false;
  }

  function renderList(query) {
    const list = $('#list'), nav = $('#cats');
    const nq = norm(query).trim();
    const match = (p) => !nq || [p.name, p.nameEn, p.nameUr, p.desc, p.descEn, p.descUr].some((x) => x && norm(x).includes(nq));
    const secs = cats.map((c) => ({ c, items: prods.filter((p) => p.categoryId === c.id && match(p)) })).filter((s) => s.items.length);
    const orphans = prods.filter((p) => !cats.some((c) => c.id === p.categoryId) && match(p));
    if (orphans.length) secs.push({ c: { id: '_x', name: t('other'), icon: '✨' }, items: orphans });
    nav.innerHTML = secs.map((s, i) => '<button class="cat' + (i ? '' : ' on') + '" data-c="' + esc(s.c.id) + '" type="button"><span aria-hidden="true">' + esc(s.c.icon || '') + '</span>' + esc(L(s.c, 'name')) + '</button>').join('');
    if (!prods.length) { list.innerHTML = '<div class="empty"><div class="ei">🧺</div><h3>' + esc(t('menuPreparing')) + '</h3><p>' + esc(t('menuPreparingSub')) + '</p></div>'; return; }
    if (!secs.length) { list.innerHTML = '<div class="empty"><div class="ei">🔍</div><h3>' + esc(t('notFound', { q: query })) + '</h3><p>' + esc(t('tryAnother')) + '</p><button class="btn soft" id="clr">' + esc(t('showAll')) + '</button></div>'; $('#clr').onclick = () => $('.sx').click(); return; }
    list.innerHTML = secs.map((s) => '<section class="sec" id="s-' + esc(s.c.id) + '" data-c="' + esc(s.c.id) + '"><div class="sec-h"><span class="ic" aria-hidden="true">' + esc(s.c.icon || '🍽️') + '</span><h2>' + esc(L(s.c, 'name')) + '</h2><span class="n">' + s.items.length + ' ' + esc(t('items')) + '</span></div>' +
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
    if (!n) return '<button class="add" type="button" aria-label="' + esc(t('add') + ' ' + L(p, 'name')) + '">+</button>';
    return '<div class="stepper" role="group" aria-label="' + esc(t('qtyInCart', { name: L(p, 'name') })) + '">' +
      '<button class="add st-plus" type="button" aria-label="' + esc(t('increase') + ' ' + L(p, 'name')) + '">+</button>' +
      '<span class="st-n">' + n + '</span>' +
      '<button class="st-dec" type="button" aria-label="' + esc(t('decrease') + ' ' + L(p, 'name')) + '">−</button></div>';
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
    if (out) b.push('<span class="bdg out">' + esc(t('soldOut')) + '</span>');
    else { P.badgesOf(p).forEach((x) => { if (x === 'popular') b.push('<span class="bdg pop">' + esc(t('popular')) + '</span>'); else if (x === 'new') b.push('<span class="bdg new">' + esc(t('newBadge')) + '</span>'); else b.push('<span class="bdg pop">' + esc(x) + '</span>'); }); }
    return '<div class="card' + (out ? ' out' : '') + (ask ? ' ask' : '') + '" role="button" tabindex="0" data-id="' + esc(p.id) + '" aria-label="' + esc(L(p, 'name')) + '">' +
      prodImg(p, 'ph') + '<div class="badges">' + b.join('') + '</div></div>' +
      '<div class="bd"><h3>' + esc(L(p, 'name')) + '</h3>' + (L(p, 'desc') ? '<p class="ds">' + esc(L(p, 'desc')) + '</p>' : '') +
      '<div class="ft"><div class="pr">' + priceHTML(p) + (p.calories ? '<div class="kcal">' + p.calories + ' ' + esc(t('kcal')) + '</div>' : '') + '</div>' +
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
    const addonRows = (list) => list.map((a) => '<label class="addon"><input type="checkbox" value="' + esc(a.name) + '"><span class="an">' + esc(L(a, 'name')) + '</span><span class="ap">' + (Number(a.price) > 0 ? '+ ' + ZQ.money(a.price, store) : esc(t('free'))) + '</span></label>').join('');
    const html = '<div class="pd">' + prodImg(p, 'pd-ph') + '</div>' +
      '<h2>' + esc(L(p, 'name')) + '</h2>' + (L(p, 'desc') ? '<p class="ds">' + esc(L(p, 'desc')) + '</p>' : '') + (p.calories ? '<span class="kcal">🔥 ' + p.calories + ' ' + esc(t('kcalFull')) + '</span>' : '') +
      (p.sizes && p.sizes.length > 1 ? '<div class="grp"><div class="grp-h"><b>' + esc(t('size')) + '</b><small>' + esc(t('required')) + '</small></div><div class="pills" data-g="size">' +
        p.sizes.map((s, i) => '<button type="button" class="pill" aria-pressed="' + (i ? 'false' : 'true') + '" data-v="' + esc(s.name) + '">' + esc(L(s, 'name')) + ' <small>' + ZQ.money(s.price, store) + '</small></button>').join('') + '</div></div>' : '') +
      P.choiceGroups(p).map((g) => '<div class="grp"><div class="grp-h"><b>' + esc(L(g, 'name')) + '</b><small>' + esc(g.required ? t('required') : t('chooseOne')) + '</small></div><div class="pills" data-opt="' + esc(g.name) + '">' +
        g.choices.map((c, i) => '<button type="button" class="pill" aria-pressed="' + (i ? 'false' : 'true') + '" data-v="' + esc(c.name) + '">' + esc(L(c, 'name')) + (c.price > 0 ? ' <small>+ ' + ZQ.money(c.price, store) + '</small>' : '') + '</button>').join('') + '</div></div>').join('') +
      (paid.length ? '<div class="grp"><div class="grp-h"><b>' + esc(t('addons')) + '</b><small>' + esc(t('optional')) + '</small></div>' + addonRows(paid) + '</div>' : '') +
      (free.length ? '<div class="grp"><div class="grp-h"><b>' + esc(t('prefs')) + '</b><small>' + esc(t('freePlural')) + '</small></div>' + addonRows(free) + '</div>' : '') +
      (out || ask ? '' : '<div class="grp"><label class="field"><span>' + esc(t('itemNote')) + ' <small>(' + esc(t('optional')) + ')</small></span><input class="inp" id="pnote" maxlength="120" placeholder="' + esc(t('itemNotePh')) + '"></label></div>') +
      '<div class="pd-foot">' + (out ? '<button class="btn ghost block" disabled>' + esc(t('unavailableNow')) + '</button>'
        : ask ? '<a class="btn wa block" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, t('askPriceWa', { name: L(p, 'name') })) + '">' + ZQ.WA_ICON + ' ' + esc(t('askPrice')) + '</a>'
          : '<div class="qty"><button type="button" data-q="-1" aria-label="' + esc(t('decrease')) + '">−</button><span id="pq">1</span><button type="button" data-q="1" aria-label="' + esc(t('increase')) + '">+</button></div><button class="btn primary" id="padd" type="button"><span>' + esc(t('addToCart')) + '</span><span id="pp"></span></button>') + '</div>';
    const sh = openSheetH(html, { label: L(p, 'name') });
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
    if (store.isOpen === false) ZQ.toast(t('closedToast'));
    const line = { productId: p.id, size: sel.size || (p.sizes && p.sizes[0] ? p.sizes[0].name : ''), addons: (sel.addons || []).slice().sort(), options: Object.assign({}, sel.options || {}), qty: sel.qty || 1, note: sel.note || '' };
    const sig = (l) => JSON.stringify([l.productId, l.size, l.addons, l.options, l.note]);
    const ex = S.cart.find((l) => sig(l) === sig(line));
    if (ex) ex.qty = Math.min(99, ex.qty + line.qty); else S.cart.push(Object.assign({ id: ZQ.uid() }, line));
    saveCart(); updateCartBar(true); refreshBadges();
    ZQ.toast(t('addedToCart', { name: L(p, 'name') }), 'ok');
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
    sheet = openSheetH('<div class="cart" id="cart"></div>', { label: t('cart'), onClose: () => { sheet = null; } });
    renderCart();
  }
  function lineDesc(l, p) {
    const bits = [];
    const sizeObj = (p.sizes || []).find((x) => x.name === l.size);
    if (l.size && p.sizes && p.sizes.length > 1) bits.push(esc(sizeObj ? L(sizeObj, 'name') : l.size));
    P.choiceGroups(p).forEach((g) => {
      const v = (l.options || {})[g.name];
      if (!v) return;
      const c = g.choices.find((x) => x.name === v);
      bits.push(esc(c ? L(c, 'name') : v));
    });
    if (l.addons.length) bits.push('+ ' + l.addons.map((a) => {
      const o = (p.addons || []).find((x) => x.name === a);
      return esc(o ? L(o, 'name') : a);
    }).join(ZQ.lang === 'en' ? ', ' : '، '));
    return bits.join(' • ') + (l.note ? '<br>✏️ ' + esc(l.note) : '');
  }
  function renderCart() {
    if (!sheet) return;
    const box = $('#cart', sheet.body);
    const scroll = sheet.el.querySelector('.sheet').scrollTop;
    const pr = cartPriced();
    if (!S.cart.length) {
      box.innerHTML = '<h2>' + esc(t('cart')) + '</h2><div class="empty"><div class="ei">🛒</div><h3>' + esc(t('cartEmpty')) + '</h3><p>' + esc(t('cartEmptySub')) + '</p><button class="btn primary" id="cgo">' + esc(t('browseMenu')) + '</button></div>';
      $('#cgo', box).onclick = () => sheet.close(); return;
    }
    const types = P.enabledTypes(store);
    const pays = P.enabledPayments(store);
    const T = P.ORDER_TYPES;
    let h = '<h2>' + esc(t('cart')) + ' <small style="font-size:14px;color:var(--muted);font-weight:600">(' + pr.count + ')</small></h2>';
    h += S.cart.map((l) => {
      const p = prods.find((x) => x.id === l.productId) || {};
      const pl = pr.lines.find((x) => x.productId === l.productId && x.size === (l.size || x.size) && x.qty === l.qty) || {};
      const u = P.unitPrice(p, l);
      return '<div class="ln" data-l="' + l.id + '"><div class="lt">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" onerror="this.remove()">' : esc(p.emoji || '🍽️')) + '</div>' +
        '<div class="li"><b>' + esc(L(p, 'name')) + '</b><small>' + lineDesc(l, p) + '</small><button class="del" type="button" data-del>' + esc(t('delete')) + '</button></div>' +
        '<div class="lr"><span class="lp">' + (u.ok ? ZQ.money(u.unit * l.qty, store) : '') + '</span><div class="qty sm"><button type="button" data-d="-1" aria-label="' + esc(t('decrease')) + '">−</button><span>' + l.qty + '</span><button type="button" data-d="1" aria-label="' + esc(t('increase')) + '">+</button></div></div></div>';
      void pl;
    }).join('');
    // نوع الطلب
    if (!types.length) h += '<div class="closed-note">' + esc(t('noOrderType')) + '</div>';
    else {
      h += '<div class="blk"><h3>' + esc(t('orderType')) + '</h3>';
      if (types.length > 1 && !S.tableFromUrl) h += '<div class="seg" role="group" aria-label="' + esc(t('orderType')) + '">' + types.map((k) => '<button type="button" data-t="' + k + '" aria-pressed="' + (S.type === k) + '">' + T[k].icon + ' ' + esc(t('type_' + k)) + '</button>').join('') + '</div>';
      else h += '<div class="pill on" style="margin-bottom:12px">' + T[S.type].icon + ' ' + esc(t('type_' + S.type)) + (S.type === 'tables' && S.table ? ' — ' + esc(t('table')) + ' ' + esc(P.tableDisplay(store, S.table)) : '') + '</div>';
      h += fieldsHTML() + '</div>';
      if (P.ASK_PAYMENT[S.type] && pays.length) {
        h += '<div class="blk"><h3>' + esc(t('paymentMethod')) + ' <small style="color:var(--muted);font-weight:500;font-size:12px">' + esc(S.type === 'delivery' ? t('onReceipt') : t('onHandover')) + '</small></h3><div class="pills" data-pay>' +
          pays.map((k) => '<button type="button" class="pill" aria-pressed="' + (S.payment === k) + '" data-v="' + k + '">' + esc(t('pay_' + k)) + '</button>').join('') + '</div></div>';
      }
    }
    if (store.hasCoupons) {
      h += '<div class="blk"><h3>' + esc(t('couponCode')) + '</h3><div class="coupon"><input class="inp" id="cpn" placeholder="' + esc(t('couponPh')) + '" value="' + esc(S.coupon) + '" maxlength="30" autocomplete="off"><button class="btn ghost" type="button" id="cpb">' + esc(couponInfo ? t('remove') : t('apply')) + '</button></div>' +
        (couponInfo && pr.coupon ? '<div class="okline">✓ ' + esc(t('couponApplied', { code: couponInfo.code })) + '</div>' : couponInfo && pr.couponError ? '<div class="errs"><div>' + esc(pr.couponError) + '</div></div>' : '') + '</div>';
    }
    h += '<div class="blk"><label class="field"><span>' + esc(t('orderNote')) + ' <small>(' + esc(t('optional')) + ')</small></span><textarea class="inp" id="onote" maxlength="200" rows="2" placeholder="' + esc(t('orderNotePh')) + '">' + esc(S.note) + '</textarea></label></div>';
    h += '<div class="sum"><div><span>' + esc(t('subtotal')) + '</span><span>' + ZQ.money(pr.subtotal, store) + '</span></div>' +
      (pr.discount ? '<div class="disc"><span>' + esc(t('discount')) + '</span><span>−' + ZQ.money(pr.discount, store) + '</span></div>' : '') +
      (S.type === 'delivery' ? '<div><span>' + esc(t('delivery')) + '</span><span>' + (pr.deliveryFee ? ZQ.money(pr.deliveryFee, store) : esc(t('free'))) + '</span></div>' : '') +
      (pr.vat ? '<div><span>' + esc(t('vat')) + ' ' + pr.vatRate + '%</span><span>' + ZQ.money(pr.vat, store) + '</span></div>' : '') +
      '<div class="tot"><span>' + esc(t('total')) + '</span><span>' + ZQ.money(pr.total, store) + '</span></div>' +
      (pr.pricesIncludeVat ? '<div class="vatn">' + esc(t('pricesIncludeVat')) + ' ' + pr.vatRate + '% (' + ZQ.money(pr.vatAmount, store) + ')</div>' : '') + '</div>';
    if (S.type === 'delivery' && Number(store.minOrder) && pr.subtotal < Number(store.minOrder)) h += '<div class="closed-note">' + esc(t('minDelivery')) + ' ' + ZQ.moneyText(store.minOrder, store) + '</div>';
    h += '<div id="errs"></div>';
    const open = store.isOpen !== false;
    h += '<div class="sticky-cta">' + (open ? '<button class="btn primary block" id="send" type="button"' + (types.length ? '' : ' disabled') + '><span>' + esc(S.type ? t('cta_' + S.type) : t('cta_dinein')) + '</span><span>•</span><span>' + ZQ.money(pr.total, store) + '</span></button>'
      : '<div class="closed-note" style="margin:0">' + esc(t('closedNoOrder')) + '</div>') + '</div>';
    box.innerHTML = h;
    sheet.el.querySelector('.sheet').scrollTop = scroll;
    bindCart(box);
  }

  function fieldsHTML() {
    const c = S.customer, ty = S.type;
    const f = (id, label, val, attrs) => '<label class="field"><span>' + label + '</span><input class="inp" id="' + id + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
    let h = '';
    if (ty === 'tables') {
      h += f('ftable', esc(t('tableNo')) + (S.tableLabel ? ' — ' + esc(S.tableLabel) : ''), S.table || '', 'inputmode="numeric" pattern="[0-9]*" maxlength="3"' + (S.tableFromUrl ? ' readonly aria-readonly="true"' : '') + ' placeholder="' + esc(t('example5')) + '"');
      if (S.tableFromUrl) {
        h += '<div class="hint" style="padding:0;margin:-4px 0 10px">🔒 ' + esc(t('tableLocked')) + '</div>';
        if (!S.tableConfirmed) h += '<div class="errs" style="margin-bottom:10px"><div>' + esc(t('tableConfirmQ', { table: P.tableDisplay(store, S.table) })) +
          '</div><button class="btn primary sm" type="button" id="ct-yes" style="margin-top:8px">' + esc(t('tableConfirmYes')) + '</button></div>';
        h += '<div class="tb-svc" style="margin-bottom:12px"><button class="btn soft" type="button" data-svc="waiter">🔔 ' + esc(t('callWaiter')) + '</button>' +
          '<button class="btn soft" type="button" data-svc="bill">🧾 ' + esc(t('askBill')) + '</button></div>';
      }
      h += f('fname', esc(t('name')) + ' <small>(' + esc(t('optional')) + ')</small>', c.name, 'maxlength="40" autocomplete="name"');
      return h;
    }
    h += f('fname', esc(t('name')), c.name, 'maxlength="40" autocomplete="name" placeholder="' + esc(t('namePh')) + '"');
    if (ty === 'delivery' || ty === 'pickup' || ty === 'curbside') h += f('fphone', esc(t('phone')), c.phone, 'type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="05xxxxxxxx" dir="ltr" style="text-align:right"');
    if (ty === 'delivery') {
      h += '<label class="field"><span>' + esc(t('deliveryAddress')) + '</span><textarea class="inp" id="faddr" maxlength="200" rows="2" placeholder="' + esc(t('addressPh')) + '">' + esc(c.address) + '</textarea></label>';
      if (Number(store.deliveryFee)) h += '<div class="hint" style="padding:0;margin:-4px 0 6px">' + esc(t('deliveryFee')) + ' ' + ZQ.moneyText(store.deliveryFee, store) + '</div>';
    }
    if (ty === 'curbside') {
      const car = S.car;
      const known = BRANDS.some((b) => b[0] === car.brand);
      const knownC = COLORS.some((x) => x[0] === car.color);
      const otherCard = '<button type="button" class="brand-card other" data-b="_other" aria-pressed="' + (!!car.brand && !known) + '" aria-label="' + esc(t('otherBrand') + ' — ' + t('writeBrand')) + '">' +
        '<span class="bc-ic">' + PLUS_ICON + '</span><span class="bc-name">' + esc(t('otherBrand')) + '</span><span class="bc-sub">' + esc(t('otherBrandSub')) + '</span><span class="bc-check" aria-hidden="true">✓</span></button>';
      h += '<div class="field"><span>' + esc(t('carBrand')) + '</span><input class="inp" id="bq" type="search" aria-label="' + esc(t('brandSearchPh')) + '" placeholder="' + esc(t('brandSearchPh')) + '" autocomplete="off" style="margin-bottom:8px">' +
        '<div class="brands" id="brands" role="group" aria-label="' + esc(t('carBrand')) + '">' + otherCard +
        BRANDS.map((b) => '<button type="button" class="brand-card" data-b="' + esc(b[0]) + '" data-s="' + esc(norm(b.join(' ') + (b[0] === 'شيفروليه' ? ' شفروليه' : ''))) + '" aria-pressed="' + (car.brand === b[0]) + '" aria-label="' + esc(brandName(b) + ' ' + brandSub(b)) + '">' +
          '<span class="bc-ic">' + CAR_ICON + '</span><span class="bc-name">' + esc(brandName(b)) + '</span><span class="bc-sub">' + esc(brandSub(b)) + '</span><span class="bc-check" aria-hidden="true">✓</span></button>').join('') + '</div>' +
        '<div class="brand-empty" id="bempty" style="display:none">' + esc(t('brandNoMatch')) + '</div>' +
        '<input class="inp" id="bother" placeholder="' + esc(t('writeBrand')) + '" maxlength="30" value="' + esc(!known ? car.brand : '') + '" style="margin-top:8px;' + (car.brand && !known ? '' : 'display:none') + '"></div>';
      h += f('fmodel', esc(t('carModel')) + ' <small>(' + esc(t('optional')) + ')</small>', car.model, 'maxlength="30" autocomplete="off" placeholder="' + esc(t('carModelPh')) + '"');
      h += '<div class="field"><span>' + esc(t('carColor')) + '</span><div class="colors" id="ccol">' + COLORS.map((x) => '<button type="button" class="pill" data-c="' + x[0] + '" aria-pressed="' + (car.color === x[0]) + '"><span class="sw" style="background:' + x[1] + '"></span>' + esc(colorName(x[0])) + '</button>').join('') +
        '<button type="button" class="pill" data-c="_other" aria-pressed="' + (!!car.color && !knownC) + '">' + esc(t('otherColor')) + '</button></div>' +
        '<input class="inp" id="cother" placeholder="' + esc(t('writeColor')) + '" maxlength="30" value="' + esc(!knownC ? car.color : '') + '" style="margin-top:8px;' + (car.color && !knownC ? '' : 'display:none') + '"></div>';
      h += f('fplate', esc(t('plate')) + ' <small>(' + esc(t('optional')) + ')</small>', car.plate, 'maxlength="12" placeholder="' + esc(t('platePh')) + '"');
      if (L(store, 'curbsideNote')) h += '<div class="hint" style="padding:0">🚗 ' + esc(L(store, 'curbsideNote')) + '</div>';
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
    bind('ftable', (v) => { if (!S.tableFromUrl) { S.table = parseInt(v, 10) || null; S.tableLabel = S.table ? P.tableName(store, S.table) : ''; } });
    const cty = $('#ct-yes', box);
    if (cty) cty.onclick = () => { setTableConfirmed(); renderCart(); render(); };
    $$('[data-svc]', box).forEach((b) => b.onclick = () => serviceRequest(b.dataset.svc, b));
    bind('fmodel', (v) => { S.car.model = v; });
    bind('fplate', (v) => { S.car.plate = v; });
    bind('onote', (v) => { S.note = v; });
    bind('bother', (v) => { S.car.brand = v.trim(); });
    bind('cother', (v) => { S.car.color = v.trim(); });
    const bq = $('#bq', box);
    if (bq) bq.oninput = () => {
      const q = norm(bq.value).trim(); let shown = 0;
      $$('#brands [data-s]', box).forEach((b) => { const hit = !q || b.dataset.s.includes(q); b.style.display = hit ? '' : 'none'; if (hit) shown++; });
      const be = $('#bempty', box); if (be) be.style.display = shown ? 'none' : '';
    };
    $$('#brands .brand-card', box).forEach((b) => b.onclick = () => {
      $$('#brands .brand-card', box).forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true');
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
      if (!code) return ZQ.toast(t('writeCodeFirst'), 'err');
      cpb.disabled = true; cpb.innerHTML = '<span class="spin"></span>';
      try { couponInfo = await ZQ.api.coupon(code); S.coupon = code; ZQ.toast(t('couponOk'), 'ok'); }
      catch (e) { couponInfo = null; S.coupon = ''; ZQ.toast(e.message, 'err'); }
      renderCart(); updateCartBar();
    };
    const send = $('#send', box);
    if (send) send.onclick = submit;
  }
  function changed() { saveCart(); renderCart(); updateCartBar(); refreshBadges(); }

  function buildOrder() {
    const o = { type: S.type, lang: ZQ.lang, items: S.cart.map((l) => ({ productId: l.productId, size: l.size, addons: l.addons, options: l.options, qty: l.qty, note: l.note })), note: S.note, coupon: couponInfo ? S.coupon : '' };
    o.customer = { name: S.customer.name, phone: S.customer.phone, address: S.type === 'delivery' ? S.customer.address : '' };
    if (S.type === 'tables') o.table = S.table;
    if (S.type === 'curbside') o.car = { brand: S.car.brand, model: S.car.model, color: S.car.color, plate: S.car.plate };
    if (P.ASK_PAYMENT[S.type]) o.payment = S.payment;
    return o;
  }
  function showErrs(list) {
    const e = $('#errs', sheet.body);
    e.innerHTML = list.length ? '<div class="errs" role="alert">' + list.map((x) => '<div>' + esc(x) + '</div>').join('') + '</div>' : '';
    if (list.length) e.scrollIntoView({ block: 'center', behavior: ZQ.reduceMotion() ? 'auto' : 'smooth' });
  }
  async function submit() {
    if (S.tableFromUrl && !S.tableConfirmed && !(await confirmTable())) {
      return showErrs([t('errTableConfirm', { table: P.tableDisplay(store, S.table) })]);
    }
    const order = buildOrder();
    const v = P.validateOrder(menu, order, { couponInfo });
    if (!v.ok) return showErrs(v.errors);
    showErrs([]);
    const btn = $('#send', sheet.body);
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span><span>' + esc(t('sending')) + '</span>';
    try {
      const res = await ZQ.api.createOrder(order);
      LS.set('zq_customer', { customer: { name: S.customer.name, phone: S.customer.phone, address: S.customer.address }, car: S.car, payment: S.payment });
      const last = { key: res.key, secret: res.secret, no: res.no, type: S.type, ts: Date.now(), arrived: false, car: S.type === 'curbside' ? Object.assign({}, S.car) : null };
      if (S.type === 'curbside') LS.set('zq_last_order', last);
      S.cart = []; S.note = ''; couponInfo = null; S.coupon = ''; saveCart(); updateCartBar(); refreshBadges();
      renderDone(res, last, order);
    } catch (e) {
      btn.disabled = false; renderCart();
      showErrs((e.data && e.data.errors) || [e.message || t('checkConn')]);
    }
  }

  function renderDone(res, last, order) {
    const box = $('#cart', sheet.body);
    const curb = last.type === 'curbside';
    const inv = window.ZQInvoice ? ZQInvoice.settings(store) : { enabled: false };
    const meta = { no: res.no, ts: last.ts, lang: ZQ.lang };
    box.innerHTML = '<div class="done"><div class="ok-ic">' + ICONS.check + '</div><h2>' + esc(t('doneTitle')) + '</h2><div class="no">#' + res.no + '</div>' +
      '<p>' + esc(t('doneSub', { total: ZQ.moneyText(res.total, store) })) + '</p>' +
      '<a class="btn wa block" id="wa" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, res.whatsappText) + '">' + ZQ.WA_ICON + ' ' + esc(t('sendWa')) + '</a>' +
      (inv.enabled ? '<button class="btn ghost block" id="invpv" type="button">' + esc(t('previewInvoice')) + '</button><div id="invbox" style="margin-top:10px"></div>' +
        '<button class="btn ghost block" id="invdl" type="button">' + esc(t('downloadInvoice')) + '</button>' +
        '<p class="inv-note" id="invnote"></p>' : '') +
      (curb ? '<div class="arrive" id="arr"><p>' + esc(t('arrivedAsk')) + '</p><button class="btn primary block" id="iam" type="button">' + esc(t('arrived')) + '</button></div>' : '') +
      (S.tableFromUrl ? '<div class="tb-svc" style="margin:10px 0"><button class="btn soft" type="button" data-svc="waiter">🔔 ' + esc(t('callWaiter')) + '</button><button class="btn soft" type="button" data-svc="bill">🧾 ' + esc(t('askBill')) + '</button></div>' : '') +
      '<button class="btn ghost block" id="again" type="button">' + esc(t('newOrder')) + '</button></div>';
    if (inv.enabled && order && res.priced) {
      $('#invpv', box).onclick = () => { const b = $('#invbox', box); b.innerHTML = b.innerHTML ? '' : ZQInvoice.previewHTML(store, order, res.priced, meta); };
      $('#invdl', box).onclick = () => { try { ZQInvoice.download(store, order, res.priced, meta); } catch (e) { ZQ.toast(t('invoiceDownloadFail'), 'err'); } };
      if (inv.autoDownload) {
        /* تحميل تلقائي بعد اعتماد الطلب، دون حجب إرسال الواتساب */
        setTimeout(() => {
          try { ZQInvoice.download(store, order, res.priced, meta); const n = $('#invnote', box); if (n) n.textContent = t('autoDownloaded'); }
          catch (e) { const n = $('#invnote', box); if (n) n.textContent = t('pressDownload'); }
        }, 600);
      }
    }
    $$('[data-svc]', box).forEach((b) => b.onclick = () => serviceRequest(b.dataset.svc, b));
    $('#again', box).onclick = () => sheet.close();
    if (curb) $('#iam', box).onclick = (e) => sendArrived(e.currentTarget, $('#arr', box));
  }
  async function sendArrived(btn, wrap) {
    const last = LS.get('zq_last_order', null); if (!last) return;
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    try {
      await ZQ.api.arrived(last.key, last.secret);
      last.arrived = true; LS.set('zq_last_order', last);
      if (wrap) wrap.innerHTML = '<p class="arrived-ok">' + esc(t('arrivedOk')) + '</p><a class="btn wa block" target="_blank" rel="noopener" href="' + ZQ.waLink(store.whatsapp, t('arrivedWa', { no: last.no }) + (((last.car || S.car).brand) ? ' — ' + P.carLabel(last.car || S.car, ZQ.lang) : '')) + '">' + ZQ.WA_ICON + ' ' + esc(t('tellWaToo')) + '</a>';
      ZQ.toast(t('arrivedToast'), 'ok');
      floatArrive();
    } catch (e) { btn.disabled = false; btn.textContent = t('arrived'); ZQ.toast(e.message, 'err'); }
  }
  function floatArrive() {
    const old = $('.float-arrive'); if (old) old.remove();
    const last = LS.get('zq_last_order', null);
    if (!last || last.arrived || Date.now() - last.ts > 3 * 3600000) return;
    const d = document.createElement('div'); d.className = 'float-arrive';
    d.innerHTML = '<button class="btn primary" type="button">' + esc(t('arrived')) + ' <small style="opacity:.8">#' + last.no + '</small></button>';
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
