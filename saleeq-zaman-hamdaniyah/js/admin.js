/* ZARRAQAI — لوحة التحكم */
(function () {
  'use strict';
  const { $, $$, esc, LS, P } = ZQ;
  const root = $('#adm');
  const VERSION = '1.5.1';
  let menu = null, store = null, view = LS.get('zq_adm_view', 'home');
  let orders = [], serviceReqs = [], rev = '', known = null, knownSvc = null, arrivedSeen = {}, pollT = null, ordFilter = 'all', ordDays = 2, newCount = 0;
  const STATUS = { new: 'جديد', preparing: 'يُجهَّز', ready: 'جاهز', cancelled: 'ملغي' };
  const TABS = [['home', '🏠', 'الرئيسية'], ['orders', '🧾', 'الطلبات'], ['menu', '📋', 'المنيو'], ['identity', '🎨', 'الهوية والطباعة'], ['settings', '⚙️', 'الإعدادات']];

  /* ───────── تشغيل ───────── */
  async function boot() {
    try { await ZQ.api.init(); } catch (e) { return fatal(e.message); }
    let pub = null;
    try { pub = await ZQ.api.menu(); } catch (e) { /* */ }
    if (pub) { ZQ.applyStore(pub.store); document.documentElement.removeAttribute('data-theme'); }
    if (ZQ.api.hasToken()) {
      try { await ZQ.api.me(); return enter(); } catch (e) { ZQ.api.clearToken(); }
    }
    loginScreen(pub && pub.store);
  }
  function fatal(msg) {
    root.innerHTML = '<div class="empty" style="padding-top:100px"><div class="ei">📡</div><h3>تعذّر الاتصال بالخادم</h3><p>' + esc(msg) + '</p><button class="btn primary" onclick="location.reload()">إعادة المحاولة</button></div>';
  }

  function loginScreen(st) {
    st = st || {};
    const logo = st.logoImage ? '<img src="' + esc(st.logoImage) + '" alt="">' : esc(st.logo || '🔐');
    root.innerHTML = '<div class="login"><form class="login-box" id="lf" autocomplete="off"><div class="logo">' + logo + '</div><h1>' + esc(st.name || 'لوحة التحكم') + '</h1><p>أدخل الرقم السري لإدارة المنيو والطلبات</p>' +
      '<input class="inp pin-in" id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="current-password" aria-label="الرقم السري" autofocus>' +
      '<label class="remember"><input type="checkbox" id="rem"> تذكّرني على هذا الجهاز</label>' +
      '<button class="btn primary block" id="lb">دخول</button><div class="lerr" id="lerr" role="alert"></div></form></div>';
    $('#pin').focus();
    $('#lf').onsubmit = async (e) => {
      e.preventDefault();
      const pin = $('#pin').value.trim(); if (!pin) return;
      const b = $('#lb'); b.disabled = true; b.innerHTML = '<span class="spin"></span>'; $('#lerr').textContent = '';
      unlockAudio();
      try {
        const r = await ZQ.api.login(pin);
        ZQ.api.setToken(r.token, $('#rem').checked);
        if (r.mustChangePin) return pinScreen(true, pin);
        enter();
      } catch (er) { $('#lerr').textContent = er.message; b.disabled = false; b.textContent = 'دخول'; $('#pin').select(); }
    };
  }

  function pinFormHTML(forced) {
    return '<ul class="rules"><li>من 4 إلى 8 أرقام</li><li>بدون تكرار (1111) ولا تسلسل (1234)</li><li>لا تشاركه مع أحد، وتغييره يُخرج كل الأجهزة الأخرى</li></ul>' +
      (forced ? '' : '<label class="field"><span>الرقم الحالي</span><input class="inp pin-in" id="pc" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password"></label>') +
      '<label class="field"><span>الرقم الجديد</span><input class="inp pin-in" id="pn" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label>' +
      '<label class="field"><span>تأكيد الرقم الجديد</span><input class="inp pin-in" id="pn2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label>' +
      '<button class="btn primary block" id="pb">حفظ الرقم الجديد</button><div class="lerr" id="perr" role="alert"></div>';
  }
  async function doChangePin(box, current, after) {
    const cur = current || $('#pc', box).value.trim(), n = $('#pn', box).value.trim(), n2 = $('#pn2', box).value.trim();
    const errEl = $('#perr', box);
    const w = ZQ.weakPin(n);
    if (w) { errEl.textContent = w; return; }
    if (n !== n2) { errEl.textContent = 'التأكيد لا يطابق الرقم الجديد'; return; }
    const b = $('#pb', box); b.disabled = true; b.innerHTML = '<span class="spin"></span>';
    try {
      const r = await ZQ.api.changePin(cur, n);
      ZQ.api.setToken(r.token, !!LS.get('zq_token', ''));
      ZQ.toast('تم تغيير الرقم السري، وأُخرجت الأجهزة الأخرى', 'ok');
      after();
    } catch (e) { errEl.textContent = e.message; b.disabled = false; b.textContent = 'حفظ الرقم الجديد'; }
  }
  function pinScreen(forced, current) {
    root.innerHTML = '<div class="login"><form class="login-box" id="pf"><div class="logo">🔑</div><h1>اختر رقمك السري</h1><p>هذا أول دخول؛ لحماية متجرك غيّر الرقم المبدئي قبل المتابعة</p>' + pinFormHTML(true) + '</form></div>';
    $('#pn').focus();
    $('#pf').onsubmit = (e) => { e.preventDefault(); doChangePin(root, current, enter); };
  }

  async function enter() {
    root.innerHTML = '<div class="a-loading"><span class="spin big"></span></div>';
    try { menu = await ZQ.api.getMenu(); } catch (e) { if (e.status === 401) { ZQ.api.clearToken(); return loginScreen(); } return fatal(e.message); }
    // تأكد أن المنيو كاملة (فيها الأكواد) قبل أي حفظ، حتى لا تُمسح الكوبونات
    if ('hasCoupons' in menu.store) { ZQ.api.clearToken(); return loginScreen(menu.store); }
    store = menu.store;
    normalize();
    ZQ.applyStore(store); document.documentElement.removeAttribute('data-theme');
    document.title = 'لوحة التحكم | ' + (store.name || '');
    shell();
    go(view);
    startPolling();
  }
  function normalize() {
    store.orderTypes = Object.assign({ delivery: false, pickup: true, dinein: false, tables: false, curbside: false }, store.orderTypes || {});
    store.tables = P.tablesConfig(store); /* {count, names[]} متوافق مع {count} القديم */
    store.paymentMethods = Object.assign({ cash: true, card: true }, store.paymentMethods || {});
    store.coupons = store.coupons || [];
    store.languages = Object.assign({ en: true, ur: true }, store.languages || {});
    store.print = ZQ.printSettings(store);
    store.qr = ZQ.qrSettings(store);
    menu.categories = menu.categories || []; menu.products = menu.products || [];
    menu.products.forEach((p) => { p.sizes = p.sizes || []; p.addons = p.addons || [];
      if (!p.options && p.addonGroups) p.options = p.addonGroups.map((g) => ({ name: g.name, choices: (g.choices || []).map((c) => typeof c === 'string' ? c : c.name) }));
      p.options = p.options || [];
      if (!p.badges && p.badge) p.badges = [p.badge];
      p.badges = p.badges || []; });
  }

  /* ───────── الهيكل والتنقل ───────── */
  function shell() {
    const logo = store.logoImage ? '<img src="' + esc(store.logoImage) + '" alt="">' : esc(store.logo || '🍽️');
    root.innerHTML = '<div class="shell"><header class="top"><div class="logo" id="tlogo">' + logo + '</div><div class="grow"><h1 id="tname">' + esc(store.name || 'متجري') + '</h1><small>لوحة التحكم</small></div>' +
      '<span class="savep" id="savep" title="حالة الحفظ">محفوظ ✓</span></header><div class="view" id="view"></div></div>' +
      '<nav class="nav" aria-label="أقسام اللوحة">' + TABS.map((t) => '<button type="button" data-v="' + t[0] + '"><span class="ni" aria-hidden="true">' + t[1] + '</span>' + t[2] + (t[0] === 'orders' ? '<span class="nb" id="nb" hidden>0</span>' : '') + '</button>').join('') + '</nav>';
    $$('.nav button').forEach((b) => b.onclick = () => go(b.dataset.v));
    $('#savep').onclick = () => { if ($('#savep').classList.contains('fail')) saveNow(); };
  }
  function go(v) {
    if (v === 'look' || v === 'tools') v = 'identity';
    if (!TABS.some((t) => t[0] === v)) v = 'home';
    view = v; LS.set('zq_adm_view', v);
    $$('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    if (v === 'orders') { newCount = 0; badge(); }
    if ((v === 'orders' || v === 'home') && pollT) poll();
    ({ home: vHome, orders: vOrders, menu: vMenu, identity: vIdentity, look: vIdentity, tools: vIdentity, settings: vSettings })[v]();
    scrollTo(0, 0);
  }
  const V = () => $('#view');

  /* ───────── الحفظ التلقائي ───────── */
  let saveT = null, saving = false, pending = false;
  function dirty() {
    setSave('saving', 'جارٍ الحفظ…');
    clearTimeout(saveT); saveT = setTimeout(saveNow, 800);
  }
  async function saveNow() {
    clearTimeout(saveT);
    if (saving) { pending = true; return; }
    saving = true; setSave('saving', 'جارٍ الحفظ…');
    try { await ZQ.api.saveMenu(menu); setSave('', 'محفوظ ✓'); }
    catch (e) {
      if (e.status === 401) { ZQ.toast('انتهت الجلسة، ادخل من جديد', 'err'); ZQ.api.clearToken(); stopPolling(); return loginScreen(store); }
      setSave('fail', 'فشل الحفظ ↻'); ZQ.toast(e.message || 'تعذّر الحفظ', 'err');
    }
    saving = false;
    if (pending) { pending = false; saveNow(); }
  }
  function setSave(cls, txt) { const s = $('#savep'); if (!s) return; s.className = 'savep ' + cls; s.textContent = txt; }
  addEventListener('beforeunload', (e) => { const s = $('#savep'); if (s && /saving|fail/.test(s.className)) { e.preventDefault(); e.returnValue = ''; } });

  /* ───────── الطلبات: استطلاع حي وتنبيه صوتي ───────── */
  let actx = null;
  function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* */ } }
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  function beep(kind) {
    if (LS.get('zq_sound', true) === false || !actx) return;
    const seq = kind === 'car' ? [[660, 0], [880, .18], [660, .36], [880, .54]] : [[880, 0], [1175, .16], [1568, .32]];
    seq.forEach(([f, t]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const s = actx.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.35, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.start(s); o.stop(s + 0.18);
    });
    if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) { /* */ }
  }
  function badge() {
    const b = $('#nb'); if (!b) return;
    const pend = orders.filter((o) => o.status === 'new').length + serviceReqs.filter((o) => o.status === 'new').length;
    b.hidden = !pend; b.textContent = pend;
    document.title = (pend ? '(' + pend + ') ' : '') + 'لوحة التحكم | ' + (store.name || '');
  }
  async function poll(force) {
    try {
      const r = await ZQ.api.listOrders({ days: Math.max(ordDays, 7), rev: force ? '' : rev });
      if (r.same) return;
      rev = r.rev; const prev = known; known = {};
      let fresh = 0, cars = 0, svcFresh = [];
      const prevSvc = knownSvc; knownSvc = {};
      serviceReqs = r.service || [];
      serviceReqs.forEach((o) => { knownSvc[o.key] = 1; if (prevSvc && !prevSvc[o.key] && o.status === 'new') svcFresh.push(o); });
      r.orders.forEach((o) => {
        known[o.key] = 1;
        if (prev && !prev[o.key] && o.status === 'new') { fresh++; o._fresh = 1; }
        if (o.arrived && !arrivedSeen[o.key]) { if (prev) cars++; arrivedSeen[o.key] = 1; }
      });
      orders = r.orders;
      if (fresh) { beep('new'); ZQ.toast(fresh === 1 ? 'طلب جديد وصل 🔔' : fresh + ' طلبات جديدة 🔔', 'ok'); newCount += fresh; }
      svcFresh.forEach((o) => { beep('car'); ZQ.toast((o.kind === 'bill' ? '🧾 طلب حساب' : '🔔 طلب نادل') + ' — طاولة ' + o.table + (o.tableLabel ? ' (' + o.tableLabel + ')' : ''), 'ok'); newCount++; });
      if (cars) { beep('car'); ZQ.toast('🚗 عميل وصل عند المحل', 'ok'); }
      badge();
      if (view === 'orders') renderOrders(); else if (view === 'home') vHome(true);
    } catch (e) {
      if (e.status === 401) { stopPolling(); ZQ.api.clearToken(); ZQ.toast('انتهت الجلسة، ادخل من جديد', 'err'); loginScreen(store); }
    }
  }
  function startPolling() {
    stopPolling(); poll(true);
    pollT = setInterval(() => { if (document.visibilityState === 'visible') poll(); }, 15000);
    document.addEventListener('visibilitychange', onVis);
  }
  function onVis() { if (document.visibilityState === 'visible') poll(); }
  function stopPolling() { clearInterval(pollT); document.removeEventListener('visibilitychange', onVis); }

  /* ───────── الرئيسية ───────── */
  function vHome(soft) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const tod = valid.filter((o) => o.createdAt >= today.getTime());
    const sales = tod.reduce((a, o) => a + o.total, 0);
    const avg = tod.length ? sales / tod.length : 0;
    const counts = {};
    valid.forEach((o) => (o.lines || []).forEach((l) => { counts[l.name] = (counts[l.name] || 0) + l.qty; }));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = top.length ? top[0][1] : 1;
    const open = store.isOpen !== false;
    const pend = orders.filter((o) => o.status === 'new' || o.status === 'preparing').length;
    V().innerHTML = '<h2 class="vt">أهلًا 👋<span class="sp"></span><span class="live" id="live">مباشر</span></h2>' +
      '<button class="bigtoggle ' + (open ? '' : 'off') + '" id="openT" type="button"><span class="bt-ic">' + (open ? '🟢' : '🔴') + '</span><span class="grow"><b>' + (open ? 'المتجر مفتوح' : 'المتجر مغلق') + '</b><small>' + (open ? 'يستقبل الطلبات الآن — اضغط للإغلاق' : 'لا يستقبل طلبات — اضغط للفتح') + '</small></span><span class="tg"><input type="checkbox" tabindex="-1" ' + (open ? 'checked' : '') + '><span></span></span></button>' +
      '<div class="stats"><div class="stat hl"><div class="sl">مبيعات اليوم</div><div class="sv">' + ZQ.money(sales, store) + '</div></div>' +
      '<div class="stat"><div class="sl">طلبات اليوم</div><div class="sv">' + tod.length + '</div></div>' +
      '<div class="stat"><div class="sl">متوسط الطلب</div><div class="sv">' + ZQ.money(avg, store) + '</div></div>' +
      '<div class="stat"><div class="sl">قيد التنفيذ</div><div class="sv">' + pend + '</div></div></div>' +
      '<div class="acard top5"><h3>🏆 الأكثر مبيعًا <small>آخر 7 أيام</small></h3>' + (top.length ? top.map((t) => '<div class="tr"><b>' + esc(t[0]) + '</b><span class="bar2"><i style="width:' + Math.round(t[1] / max * 100) + '%"></i></span><span class="tn">' + t[1] + '</span></div>').join('')
        : '<div class="empty sm"><div class="ei">📈</div><h3>لا مبيعات بعد</h3><p>تظهر هنا الأصناف الأكثر طلبًا</p></div>') + '</div>' +
      '<div class="acard"><h3>⚡ اختصارات</h3><div class="btnrow"><button class="btn soft" data-go="orders">🧾 الطلبات</button><button class="btn soft" data-go="menu">➕ منتج جديد</button><a class="btn ghost" href="./" target="_blank">👁️ افتح المنيو</a><button class="btn ghost" data-go="identity">🎨 الهوية والطباعة</button></div></div>';
    $('#openT').onclick = () => { store.isOpen = !open; dirty(); vHome(); ZQ.toast(store.isOpen ? 'المتجر مفتوح الآن' : 'تم إغلاق المتجر', 'ok'); };
    $$('[data-go]').forEach((b) => b.onclick = () => { go(b.dataset.go); if (b.textContent.includes('منتج')) editProduct(null); });
    void soft;
  }

  /* ───────── الطلبات ───────── */
  function vOrders() {
    V().innerHTML = '<h2 class="vt">الطلبات<span class="sp"></span><span class="live" id="live">تحديث تلقائي</span></h2>' +
      '<div class="mtools"><select class="inp" id="odays" style="flex:none;width:auto"><option value="1">اليوم</option><option value="2">يومان</option><option value="7">أسبوع</option><option value="31">شهر</option></select>' +
      '<button class="btn ghost" id="snd" type="button"></button><button class="btn ghost" id="rf" type="button">↻ تحديث</button></div>' +
      '<div class="fchips" id="fch"></div><div id="olist"></div>';
    const sel = $('#odays'); sel.value = String(ordDays);
    sel.onchange = () => { ordDays = Number(sel.value); rev = ''; poll(true); renderOrders(); };
    const snd = $('#snd'); const upd = () => { snd.textContent = LS.get('zq_sound', true) === false ? '🔕 الصوت مغلق' : '🔔 الصوت مفعّل'; };
    upd(); snd.onclick = () => { LS.set('zq_sound', LS.get('zq_sound', true) === false); unlockAudio(); upd(); if (LS.get('zq_sound', true)) beep('new'); };
    $('#rf').onclick = () => poll(true);
    renderOrders();
  }
  function renderOrders() {
    const box = $('#olist'); if (!box) return;
    const since = Date.now() - ordDays * 86400000;
    const list = orders.filter((o) => o.createdAt >= since);
    const F = [['all', 'الكل'], ['new', 'جديد'], ['preparing', 'يُجهَّز'], ['ready', 'جاهز'], ['cancelled', 'ملغي'], ['curbside', '🚗 في السيارة']];
    const cnt = (k) => k === 'all' ? list.length : k === 'curbside' ? list.filter((o) => o.type === 'curbside' && o.status !== 'ready' && o.status !== 'cancelled').length : list.filter((o) => o.status === k).length;
    $('#fch').innerHTML = F.filter((f) => f[0] !== 'curbside' || store.orderTypes.curbside || list.some((o) => o.type === 'curbside'))
      .map((f) => '<button class="fchip' + (ordFilter === f[0] ? ' on' : '') + '" data-f="' + f[0] + '">' + f[1] + ' <i>' + cnt(f[0]) + '</i></button>').join('');
    $$('#fch .fchip').forEach((b) => b.onclick = () => { ordFilter = b.dataset.f; renderOrders(); });
    const shown = list.filter((o) => ordFilter === 'all' ? true : ordFilter === 'curbside' ? o.type === 'curbside' && o.status !== 'ready' && o.status !== 'cancelled' : o.status === ordFilter)
      .sort((a, b) => (b.arrived && b.status !== 'ready' ? 1 : 0) - (a.arrived && a.status !== 'ready' ? 1 : 0) || b.createdAt - a.createdAt);
    const svc = serviceReqs.filter((o) => o.createdAt >= since && o.status === 'new');
    const svcHTML = svc.length ? '<div class="acard" style="border:2px solid var(--p)"><h3>🍽️ طلبات خدمة الطاولات</h3>' + svc.map((o) =>
      '<div class="sw-row"><div class="grow"><b>' + (o.kind === 'bill' ? '🧾 طلب الحساب' : '🔔 طلب نادل') + ' — طاولة ' + o.table + (o.tableLabel ? ' (' + esc(o.tableLabel) + ')' : '') + '</b><small>' + ZQ.clock(o.createdAt) + ' • ' + ZQ.timeAgo(o.createdAt) + '</small></div>' +
      '<button class="btn sm primary" type="button" data-svcdone="' + esc(o.key) + '">تم ✓</button></div>').join('') + '</div>' : '';
    if (!shown.length && !svc.length) { box.innerHTML = '<div class="empty"><div class="ei">🧾</div><h3>' + (list.length ? 'لا طلبات بهذا الفلتر' : 'لا طلبات بعد') + '</h3><p>' + (list.length ? 'جرّب فلترًا آخر' : 'الطلبات الجديدة تظهر هنا تلقائيًا مع تنبيه صوتي') + '</p></div>'; return; }
    box.innerHTML = svcHTML + shown.map(orderHTML).join('');
    $$('[data-svcdone]', box).forEach((b) => b.onclick = async () => {
      b.disabled = true;
      try { await ZQ.api.setServiceStatus(b.dataset.svcdone, 'done'); const r = serviceReqs.find((x) => x.key === b.dataset.svcdone); if (r) r.status = 'done'; rev = ''; badge(); renderOrders(); }
      catch (e) { b.disabled = false; ZQ.toast(e.message, 'err'); }
    });
    $$('.ord', box).forEach((el) => {
      const o = orders.find((x) => x.key === el.dataset.k);
      $$('.st', el).forEach((b) => b.onclick = async () => {
        if (b.dataset.s === o.status) return;
        if (b.dataset.s === 'cancelled' && !(await ZQ.ask('إلغاء الطلب #' + o.no + '؟', { yes: 'إلغاء الطلب', no: 'رجوع', danger: true }))) return;
        const old = o.status; o.status = b.dataset.s; renderOrders(); badge();
        try { await ZQ.api.setStatus(o.key, o.status); rev = ''; } catch (e) { o.status = old; renderOrders(); ZQ.toast(e.message, 'err'); }
      });
      $('.pr', el).onclick = () => printOrder(o);
      const pvb = $('.pv', el); if (pvb) pvb.onclick = () => { const b = $('.invprev', el); b.innerHTML = b.innerHTML ? '' : ZQInvoice.previewHTML(store, o, pricedOf(o), { no: o.no, ts: o.createdAt }); };
    });
    orders.forEach((o) => { delete o._fresh; });
  }
  const colorHex = (name) => ({ 'أبيض': '#fff', 'أسود': '#151515', 'فضي': '#C9CDD2', 'رمادي': '#7D838A', 'أحمر': '#C62828', 'أزرق': '#1E63C9', 'كحلي': '#1C2D4F', 'بيج': '#D9C7A5', 'بني': '#6D4C33', 'أخضر': '#2E7D32', 'ذهبي': '#C8A23C', 'برتقالي': '#E8711A' }[name] || 'linear-gradient(135deg,#eee,#999)');
  function orderHTML(o) {
    const T = P.ORDER_TYPES[o.type] || { icon: '', label: o.type };
    const c = o.customer || {};
    const intl = ZQ.saPhoneIntl(c.phone);
    const waMsg = o.status === 'ready' ? 'مرحبًا ' + (c.name || '') + '، طلبك رقم #' + o.no + ' جاهز ✅' : 'مرحبًا ' + (c.name || '') + '، بخصوص طلبك رقم #' + o.no + ' من ' + (store.name || '');
    return '<article class="ord s-' + o.status + (o._fresh ? ' fresh' : '') + '" data-k="' + esc(o.key) + '"><div class="ord-h"><span class="ord-no">#' + o.no + '</span><span class="ttag">' + T.icon + ' ' + T.label + '</span><span class="stag s-' + o.status + '">' + STATUS[o.status] + '</span><span class="tm" title="' + new Date(o.createdAt).toLocaleString('ar-SA-u-nu-latn') + '">' + ZQ.clock(o.createdAt) + ' • ' + ZQ.timeAgo(o.createdAt) + '</span></div>' +
      '<div class="ord-b">' +
      (o.car ? '<div class="carcard"><span class="cc" style="background:' + colorHex(o.car.color) + '"></span><div><div class="cb">' + esc([P.normalizeCarBrand(o.car.brand), o.car.model, o.car.color].filter(Boolean).join(' • ')) + '</div>' + (o.car.plate ? '<div class="cp">لوحة ' + esc(o.car.plate) + '</div>' : '') + '</div>' + (o.arrived && o.status !== 'ready' && o.status !== 'cancelled' ? '<span class="arr">وصل 🚗</span>' : '') + '</div>' : '') +
      (o.table ? '<div class="tablecard">🍽️ طاولة ' + o.table + (o.tableLabel ? ' — ' + esc(o.tableLabel) : '') + '</div>' : '') +
      '<div class="cust"><span class="grow">👤 ' + esc(c.name || 'بدون اسم') + (c.phone ? ' <span style="color:var(--muted);direction:ltr;unicode-bidi:isolate">' + esc(c.phone) + '</span>' : '') + '</span>' +
      (c.phone ? '<a class="ic w" href="' + ZQ.waLink(intl, waMsg) + '" target="_blank" rel="noopener" aria-label="واتساب العميل">' + ZQ.WA_ICON + '</a><a class="ic" href="tel:' + esc(c.phone) + '" aria-label="اتصال">📞</a>' : '') + '</div>' +
      (o.type === 'delivery' && c.address ? '<div class="addr">🏠 ' + esc(c.address) + '</div>' : '') +
      '<div class="olines">' + (o.lines || []).map((l) => {
        const sub = [l.size, ...Object.values(l.options || {}), l.addons.length ? '+ ' + l.addons.map((a) => a.name).join('، ') : ''].filter(Boolean).join(' • ');
        return '<div class="ol"><span class="q">' + l.qty + '×</span><span class="n">' + esc(l.name) + (sub ? '<small>' + esc(sub) + '</small>' : '') + (l.note ? '<small>✏️ ' + esc(l.note) + '</small>' : '') + '</span><span class="t">' + P.fmt(l.total) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="ofoot">' + (o.payment ? '<span>' + P.PAYMENT[o.payment] + '</span>' : '') + (o.coupon ? '<span>🏷️ ' + esc(o.coupon.code) + ' (−' + P.fmt(o.discount) + ')</span>' : '') + (o.deliveryFee ? '<span>🛵 ' + P.fmt(o.deliveryFee) + '</span>' : '') +
      '<span class="tt">' + ZQ.money(o.total, store) + '</span></div>' + (o.note ? '<div class="onote">📝 ' + esc(o.note) + '</div>' : '') + '</div>' +
      '<div class="ord-a">' + Object.keys(STATUS).map((s) => '<button class="st s-' + s + (o.status === s ? ' on' : '') + '" data-s="' + s + '" type="button">' + STATUS[s] + '</button>').join('') + '<button class="pr" type="button" aria-label="طباعة الفاتورة" title="طباعة الفاتورة">🖨️</button><button class="pv" type="button" aria-label="معاينة الفاتورة" title="معاينة الفاتورة">🧾</button></div><div class="invprev"></div></article>';
  }
  function pricedOf(o) {
    const vatAmount = o.vatAmount != null ? o.vatAmount : (o.vat || 0);
    return { lines: o.lines || [], subtotal: o.subtotal || 0, discount: o.discount || 0, coupon: o.coupon || null,
      deliveryFee: o.deliveryFee || 0, vat: o.vat || 0, vatAmount, vatRate: o.vatRate != null ? o.vatRate : P.vatRate(store),
      beforeVat: o.beforeVat != null ? o.beforeVat : P.r2((o.total || 0) - vatAmount), total: o.total || 0 };
  }
  function printOrder(o) {
    /* طباعة الفاتورة نفسها بعرض الطابعة الحرارية المختار في الإعدادات */
    if (window.ZQInvoice) return ZQInvoice.print(store, o, pricedOf(o), { no: o.no, ts: o.createdAt });
  }
  /* ───────── المنيو: الأقسام والمنتجات ───────── */
  let mq = '';
  const sortBy = (a, b) => (a.order || 0) - (b.order || 0);
  const thumb = (p) => (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + (p.image ? '' : esc(p.emoji || '🍽️'));
  function vMenu() {
    V().innerHTML = '<h2 class="vt">المنيو<span class="sp"></span><small style="font-size:13px;color:var(--muted);font-weight:600">' + menu.products.length + ' صنف</small></h2>' +
      '<div class="mtools"><input class="inp" id="mq" type="search" placeholder="ابحث في المنتجات…" value="' + esc(mq) + '"><button class="btn primary" id="addP" type="button">+ منتج</button><button class="btn ghost" id="addC" type="button">+ قسم</button></div>' +
      '<p class="hint" style="padding:0 2px 10px">اسحب ⠿ لإعادة الترتيب. التغييرات تُحفظ تلقائيًا.</p><div id="mcats"></div>';
    $('#mq').oninput = ZQ.debounce((e) => { mq = $('#mq').value; renderMenuList(); }, 150);
    $('#addP').onclick = () => editProduct(null);
    $('#addC').onclick = () => editCategory(null);
    renderMenuList();
  }
  function renderMenuList() {
    const box = $('#mcats'); if (!box) return;
    const cats = menu.categories.slice().sort(sortBy);
    const q = mq.trim();
    if (!cats.length) { box.innerHTML = '<div class="empty"><div class="ei">📋</div><h3>ابدأ بإضافة قسم</h3><p>مثل: مشروبات ساخنة، حلويات…</p><button class="btn primary" id="fc">+ أول قسم</button></div>'; $('#fc').onclick = () => editCategory(null); return; }
    box.innerHTML = cats.map((c) => {
      const ps = menu.products.filter((p) => p.categoryId === c.id && (!q || p.name.includes(q))).sort(sortBy);
      if (q && !ps.length) return '';
      return '<div class="catbox' + (c.hidden ? ' hiddencat' : '') + '" data-id="' + esc(c.id) + '"><div class="cat-h"><button class="handle" data-drag aria-label="اسحب لترتيب القسم" type="button">⠿</button><span class="ci">' + esc(c.icon || '📁') + '</span><b>' + esc(c.name) + (c.hidden ? ' <small>(مخفي)</small>' : '') + '</b><small>' + ps.length + '</small>' +
        '<button class="ib" data-ec type="button" aria-label="تعديل القسم">✏️</button></div><div class="plist" data-cat="' + esc(c.id) + '">' +
        ps.map((p) => {
          const mp = P.minPrice(p);
          return '<div class="prow' + (p.available === false ? ' off' : '') + (p.hidden ? ' hid' : '') + '" data-id="' + esc(p.id) + '"><button class="handle" data-drag aria-label="اسحب لترتيب المنتج" type="button"' + (q ? ' disabled' : '') + '>⠿</button><div class="th">' + thumb(p) + '</div>' +
            '<div class="pi" data-ep><b>' + esc(p.name) + '</b>' + (p.needsReview || mp === null ? '<small class="warn">⚠️ سعر غير محدد</small>' : '<small>' + (p.sizes.length > 1 ? 'من ' : '') + ZQ.moneyText(mp, store) + (p.hidden ? ' • مخفي' : '') + (p.available === false ? ' • نفد' : '') + '</small>') + '</div>' +
            '<label class="tg" title="متوفر"><input type="checkbox" data-av ' + (p.available !== false ? 'checked' : '') + ' aria-label="متوفر"><span></span></label></div>';
        }).join('') + '</div><div class="addrow"><button class="btn sm soft" data-ap type="button">+ منتج في «' + esc(c.name) + '»</button></div></div>';
    }).join('') || '<div class="empty sm"><div class="ei">🔍</div><h3>لا نتائج</h3></div>';
    $$('.catbox', box).forEach((cb) => {
      const c = menu.categories.find((x) => x.id === cb.dataset.id);
      $('[data-ec]', cb).onclick = () => editCategory(c);
      $('[data-ap]', cb).onclick = () => editProduct(null, c.id);
      $$('.prow', cb).forEach((r) => {
        const p = menu.products.find((x) => x.id === r.dataset.id);
        $('[data-ep]', r).onclick = () => editProduct(p);
        $('.th', r).onclick = () => editProduct(p);
        $('[data-av]', r).onchange = (e) => { p.available = e.target.checked; r.classList.toggle('off', !p.available); dirty(); ZQ.toast(p.available ? '«' + p.name + '» متوفر' : '«' + p.name + '» صار «نفد»', 'ok'); };
      });
      if (!q) sortable($('.plist', cb), '.prow', (ids) => { ids.forEach((id, i) => { const p = menu.products.find((x) => x.id === id); if (p) p.order = i + 1; }); dirty(); });
    });
    if (!q) sortable(box, '.catbox', (ids) => { ids.forEach((id, i) => { const c = menu.categories.find((x) => x.id === id); if (c) c.order = i + 1; }); dirty(); });
  }

  /* سحب وإفلات يعمل باللمس والفأرة */
  function sortable(container, sel, done) {
    if (container._sortable) return; container._sortable = 1;
    container.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-drag]'); if (!h || h.disabled) return;
      const item = h.closest(sel); if (!item || item.parentElement !== container) return;
      e.preventDefault(); e.stopPropagation();
      try { h.setPointerCapture(e.pointerId); } catch (er) { /* */ }
      item.classList.add('dragging');
      let moved = false, raf = 0;
      const move = (ev) => {
        const y = ev.clientY; moved = true;
        const sibs = Array.from(container.children).filter((x) => x.matches(sel) && x !== item);
        let before = null;
        for (const s of sibs) { const r = s.getBoundingClientRect(); if (y < r.top + r.height / 2) { before = s; break; } }
        if (before) { if (item.nextElementSibling !== before) container.insertBefore(item, before); }
        else { const last = sibs[sibs.length - 1]; if (last && last.nextElementSibling !== item) last.after(item); }
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { if (y < 90) scrollBy(0, -14); else if (y > innerHeight - 110) scrollBy(0, 14); });
      };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        item.classList.remove('dragging');
        if (moved) done(Array.from(container.children).filter((x) => x.matches(sel)).map((x) => x.dataset.id));
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }

  function editCategory(c) {
    const isNew = !c;
    c = c || { id: 'c' + Date.now().toString(36), name: '', icon: '🍽️', order: menu.categories.length + 1 };
    const count = menu.products.filter((p) => p.categoryId === c.id).length;
    const s = ZQ.openSheet('<h2 class="t">' + (isNew ? 'قسم جديد' : 'تعديل القسم') + '</h2>' +
      '<div class="grid2" style="grid-template-columns:90px 1fr"><label class="field"><span>رمز</span><input class="inp" id="ci" value="' + esc(c.icon) + '" maxlength="4" style="text-align:center;font-size:22px"></label>' +
      '<label class="field"><span>اسم القسم</span><input class="inp" id="cn" value="' + esc(c.name) + '" maxlength="40" placeholder="مثال: مشروبات باردة" autofocus></label></div>' +
      '<div class="grid2"><label class="field"><span>اسم القسم بالإنجليزية <small>(اختياري)</small></span><input class="inp" id="cnEn" value="' + esc(c.nameEn || '') + '" maxlength="60" dir="ltr" style="text-align:left" placeholder="Cold drinks"></label>' +
      '<label class="field"><span>اسم القسم بالأردية <small>(اختياري)</small></span><input class="inp" id="cnUr" value="' + esc(c.nameUr || '') + '" maxlength="60" placeholder="ٹھنڈے مشروبات"></label></div>' +
      '<div class="sw-row"><div class="grow"><b>إخفاء القسم</b><small>لا يظهر للزبائن مع منتجاته</small></div><label class="tg"><input type="checkbox" id="ch" ' + (c.hidden ? 'checked' : '') + '><span></span></label></div>' +
      '<div class="row2" style="margin-top:16px"><button class="btn primary" id="cs">حفظ</button>' + (isNew ? '<button class="btn ghost" id="cx">إلغاء</button>' : '<button class="btn ghost" id="cd" style="color:var(--bad)">حذف القسم</button>') + '</div>', { cls: 'small' });
    const b = s.body;
    $('#cs', b).onclick = () => {
      const name = $('#cn', b).value.trim(); if (!name) { $('#cn', b).classList.add('err'); return; }
      c.name = name; c.nameEn = $('#cnEn', b).value.trim(); c.nameUr = $('#cnUr', b).value.trim();
      c.icon = $('#ci', b).value.trim() || '🍽️'; c.hidden = $('#ch', b).checked || undefined;
      if (isNew) menu.categories.push(c);
      dirty(); s.close(); if (view === 'menu') renderMenuList();
    };
    if ($('#cx', b)) $('#cx', b).onclick = s.close;
    if ($('#cd', b)) $('#cd', b).onclick = async () => {
      if (!(await ZQ.ask(count ? 'حذف القسم «' + c.name + '» ومنتجاته (' + count + ')؟ لا يمكن التراجع.' : 'حذف القسم «' + c.name + '»؟', { yes: 'احذف', danger: true, icon: '🗑️' }))) return;
      menu.categories = menu.categories.filter((x) => x !== c); menu.products = menu.products.filter((p) => p.categoryId !== c.id);
      dirty(); s.close(); renderMenuList();
    };
  }

  function editProduct(p, catId) {
    if (!menu.categories.length) { ZQ.toast('أضف قسمًا أولًا', 'err'); return editCategory(null); }
    const isNew = !p;
    const d = JSON.parse(JSON.stringify(p || { id: 'p' + Date.now().toString(36), categoryId: catId || menu.categories.slice().sort(sortBy)[0].id, name: '', desc: '', price: null, sizes: [], addons: [], options: [], emoji: '🍽️', image: '', imageSource: 'placeholder', available: true, needsReview: false, badges: [], order: 999 }));
    d.sizes = d.sizes || []; d.addons = d.addons || []; d.options = d.options || []; d.badges = d.badges || [];
    const s = ZQ.openSheet('<div id="pe"></div>', { label: 'تعديل منتج' });
    const box = $('#pe', s.body);
    function rowsHTML(list, kind) {
      return list.map((x, i) => kind === 'options'
        ? '<div class="er" data-i="' + i + '"><input class="inp" data-f="name" value="' + esc(x.name) + '" placeholder="اسم الخيار: الحرارة" maxlength="30"><input class="inp" data-f="choices" value="' + esc((x.choices || []).join('، ')) + '" placeholder="حار، بارد" maxlength="120"><button class="x" type="button" data-x aria-label="حذف">✕</button></div>'
        : '<div class="er" data-i="' + i + '"><input class="inp" data-f="name" value="' + esc(x.name) + '" placeholder="' + (kind === 'sizes' ? 'صغير' : 'حليب إضافي') + '" maxlength="40"><input class="inp pr" data-f="price" value="' + (x.price == null ? '' : x.price) + '" inputmode="decimal" placeholder="0"><button class="x" type="button" data-x aria-label="حذف">✕</button></div>').join('');
    }
    function draw() {
      const libSug = ZQ.library.items ? ZQ.library.match(d.name).slice(0, 1) : [];
      box.innerHTML = '<h2 class="t">' + (isNew ? 'منتج جديد' : 'تعديل المنتج') + '</h2>' +
        '<label class="field"><span>اسم المنتج</span><input class="inp" id="pn" value="' + esc(d.name) + '" maxlength="80" placeholder="مثال: لاتيه"></label>' +
        '<label class="field"><span>الوصف <small>(اختياري)</small></span><textarea class="inp" id="pd" maxlength="300" rows="2" placeholder="سطر قصير يشهّي الزبون">' + esc(d.desc) + '</textarea></label>' +
        '<div class="acard" style="background:var(--bg);box-shadow:none"><h3>🌐 ترجمة المنتج <small>اختيارية؛ الفارغ يظهر بالعربية كما هو</small></h3>' +
        '<div class="grid2"><label class="field"><span>الاسم بالإنجليزية</span><input class="inp" id="pnEn" value="' + esc(d.nameEn || '') + '" maxlength="80" dir="ltr" style="text-align:left" placeholder="Latte"></label>' +
        '<label class="field"><span>الاسم بالأردية</span><input class="inp" id="pnUr" value="' + esc(d.nameUr || '') + '" maxlength="80" placeholder="لیٹے"></label></div>' +
        '<label class="field"><span>الوصف بالإنجليزية</span><textarea class="inp" id="pdEn" maxlength="300" rows="2" dir="ltr" style="text-align:left">' + esc(d.descEn || '') + '</textarea></label>' +
        '<label class="field" style="margin:0"><span>الوصف بالأردية</span><textarea class="inp" id="pdUr" maxlength="300" rows="2">' + esc(d.descUr || '') + '</textarea></label></div>' +
        '<div class="grid2"><label class="field"><span>القسم</span><select class="inp" id="pc">' + menu.categories.slice().sort(sortBy).map((c) => '<option value="' + esc(c.id) + '"' + (c.id === d.categoryId ? ' selected' : '') + '>' + esc(c.icon + ' ' + c.name) + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>السعر ' + (d.sizes.length ? '<small>(من الأحجام)</small>' : '') + '</span><input class="inp" id="pp" inputmode="decimal" value="' + (d.sizes.length ? (P.minPrice(d) == null ? '' : P.minPrice(d)) : (d.price == null ? '' : d.price)) + '"' + (d.sizes.length ? ' disabled' : '') + ' placeholder="اتركه فارغًا = اسأل عن السعر" style="direction:ltr;text-align:center"></label></div>' +
        '<div class="field"><span>الصورة</span><div class="imgbox"><div class="iv">' + (d.image ? '<img src="' + esc(d.image) + '" alt="">' : esc(d.emoji || '🍽️')) + '</div><div class="ia">' +
        '<label class="btn sm soft" style="cursor:pointer">📷 رفع صورة<input type="file" accept="image/*" id="pf" hidden></label><button class="btn sm ghost" id="plib" type="button">🖼️ من المكتبة' + (libSug.length && !d.image ? ' (مقترحة)' : '') + '</button>' + (d.image ? '<button class="btn sm ghost" id="prm" type="button" style="color:var(--bad)">إزالة الصورة</button>' : '') + '</div></div></div>' +
        '<div class="grid2" style="grid-template-columns:90px 1fr"><label class="field"><span>رمز بديل</span><input class="inp" id="pe2" value="' + esc(d.emoji || '') + '" maxlength="4" style="text-align:center;font-size:22px"></label>' +
        '<label class="field"><span>السعرات <small>(اختياري)</small></span><input class="inp" id="pk" inputmode="numeric" value="' + (d.calories == null ? '' : d.calories) + '" placeholder="مثال: 190"></label></div>' +
        '<div class="acard" style="background:var(--bg);box-shadow:none"><h3>📏 الأحجام <small>إن وُجدت؛ أقل سعر يظهر «يبدأ من»</small></h3><div class="ed-rows" id="rs">' + rowsHTML(d.sizes, 'sizes') + '</div><button class="btn sm ghost" data-add="sizes" type="button">+ حجم</button></div>' +
        '<div class="acard" style="background:var(--bg);box-shadow:none"><h3>🔘 خيارات <small>اختيار واحد مثل حار/بارد</small></h3><div class="ed-rows" id="ro">' + rowsHTML(d.options, 'options') + '</div><button class="btn sm ghost" data-add="options" type="button">+ خيار</button></div>' +
        '<div class="acard" style="background:var(--bg);box-shadow:none"><h3>➕ الإضافات <small>السعر 0 = مجانية</small></h3><div class="ed-rows" id="ra">' + rowsHTML(d.addons, 'addons') + '</div><button class="btn sm ghost" data-add="addons" type="button">+ إضافة</button></div>' +
        '<div class="field"><span>الشارات</span><div class="chkrow"><label><input type="checkbox" data-bd="popular" ' + (d.badges.includes('popular') ? 'checked' : '') + '> الأكثر طلبًا</label><label><input type="checkbox" data-bd="new" ' + (d.badges.includes('new') ? 'checked' : '') + '> جديد</label></div></div>' +
        '<div class="sw-row"><div class="grow"><b>متوفر</b><small>إيقافه يُظهر «نفد» للزبائن</small></div><label class="tg"><input type="checkbox" id="pav" ' + (d.available !== false ? 'checked' : '') + '><span></span></label></div>' +
        '<div class="sw-row"><div class="grow"><b>إخفاء المنتج</b><small>لا يظهر للزبائن نهائيًا</small></div><label class="tg"><input type="checkbox" id="phd" ' + (d.hidden ? 'checked' : '') + '><span></span></label></div>' +
        '<div class="errs" id="perr" hidden></div>' +
        '<div class="sticky-cta" style="display:flex;gap:8px"><button class="btn primary" id="psave" style="flex:1">حفظ المنتج</button>' + (isNew ? '' : '<button class="btn ghost" id="pdel" style="color:var(--bad)">حذف</button>') + '</div>';
      bind();
    }
    function readRows() {
      const rd = (id, kind) => $$('#' + id + ' .er', box).map((r) => {
        const name = $('[data-f=name]', r).value.trim();
        if (kind === 'options') return { name, choices: $('[data-f=choices]', r).value.split(/[،,]/).map((x) => x.trim()).filter(Boolean) };
        const pv = $('[data-f=price]', r).value.trim().replace(/[٠-٩]/g, (ch) => '٠١٢٣٤٥٦٧٨٩'.indexOf(ch));
        return { name, price: pv === '' ? (kind === 'addons' ? 0 : null) : Number(pv) };
      });
      d.sizes = rd('rs', 'sizes'); d.options = rd('ro', 'options'); d.addons = rd('ra', 'addons');
    }
    function readAll() {
      d.name = $('#pn', box).value.trim(); d.desc = $('#pd', box).value.trim(); d.categoryId = $('#pc', box).value;
      d.nameEn = $('#pnEn', box).value.trim(); d.nameUr = $('#pnUr', box).value.trim();
      d.descEn = $('#pdEn', box).value.trim(); d.descUr = $('#pdUr', box).value.trim();
      d.emoji = $('#pe2', box).value.trim() || '🍽️';
      const k = $('#pk', box).value.trim(); d.calories = k === '' ? null : Number(k) || null;
      if (!d.sizes.length) { const pv = $('#pp', box).value.trim().replace(/[٠-٩]/g, (ch) => '٠١٢٣٤٥٦٧٨٩'.indexOf(ch)); d.price = pv === '' ? null : Number(pv); }
      d.badges = $$('[data-bd]', box).filter((x) => x.checked).map((x) => x.dataset.bd);
      d.available = $('#pav', box).checked; d.hidden = $('#phd', box).checked || undefined;
      readRows();
    }
    function bind() {
      $$('[data-add]', box).forEach((b) => b.onclick = () => { readAll(); d[b.dataset.add].push(b.dataset.add === 'options' ? { name: '', choices: [] } : { name: '', price: b.dataset.add === 'addons' ? 0 : null }); draw(); const rows = $$('#' + { sizes: 'rs', options: 'ro', addons: 'ra' }[b.dataset.add] + ' .er', box); const last = rows[rows.length - 1]; if (last) $('input', last).focus(); });
      $$('.er [data-x]', box).forEach((b) => b.onclick = () => { readAll(); const r = b.closest('.er'); const kind = { rs: 'sizes', ro: 'options', ra: 'addons' }[r.parentElement.id]; d[kind].splice(Number(r.dataset.i), 1); draw(); });
      $$('#rs [data-f=price]', box).forEach((i) => i.oninput = () => { readRows(); const mp = P.minPrice(d); $('#pp', box).value = mp == null ? '' : mp; });
      $('#pf', box).onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        readAll();
        const iv = $('.iv', box); iv.innerHTML = '<span class="spin big"></span>';
        try {
          const blob = await ZQ.resizeImage(f, 800);
          d.image = await ZQ.api.uploadImage(blob); d.imageSource = 'user';
          ZQ.toast('تم رفع الصورة', 'ok');
        } catch (er) { ZQ.toast(er.message || 'تعذّر رفع الصورة', 'err'); }
        draw();
      };
      $('#plib', box).onclick = async () => { readAll(); await ZQ.library.load(); pickLibrary(d, (file) => { d.image = file; d.imageSource = 'library'; draw(); }); };
      if ($('#prm', box)) $('#prm', box).onclick = () => { readAll(); d.image = ''; d.imageSource = 'placeholder'; draw(); };
      $('#psave', box).onclick = () => {
        readAll();
        const errs = [];
        if (d.name.length < 2) errs.push('اكتب اسم المنتج');
        if (d.sizes.some((x) => !x.name)) errs.push('كل حجم يحتاج اسمًا');
        if (d.sizes.some((x) => x.price == null || isNaN(x.price) || x.price < 0)) errs.push('أسعار الأحجام غير صحيحة');
        if (!d.sizes.length && d.price != null && (isNaN(d.price) || d.price < 0)) errs.push('السعر غير صحيح');
        if (d.addons.some((x) => !x.name || isNaN(x.price) || x.price < 0)) errs.push('تحقق من أسماء الإضافات وأسعارها');
        if (d.options.some((x) => !x.name || x.choices.length < 2)) errs.push('كل خيار يحتاج اسمًا واختيارين على الأقل');
        const pe = $('#perr', box);
        if (errs.length) { pe.hidden = false; pe.innerHTML = errs.map((x) => '<div>' + esc(x) + '</div>').join(''); pe.scrollIntoView({ block: 'center' }); return; }
        const prevSizes = {}; (p && p.sizes || []).forEach((x) => { prevSizes[x.name] = x; });
        d.sizes.forEach((x) => { const o = prevSizes[x.name]; if (o) { x.nameEn = o.nameEn || ''; x.nameUr = o.nameUr || ''; } });
        const prevAddons = {}; (p && p.addons || []).forEach((x) => { prevAddons[x.name] = x; });
        d.addons.forEach((x) => { const o = prevAddons[x.name]; if (o) { x.nameEn = o.nameEn || ''; x.nameUr = o.nameUr || ''; } });
        if (d.sizes.length) d.price = P.minPrice(d);
        d.needsReview = d.price == null;
        // الحفظ بالعقد الموحد: addonGroups مسعّرة وإلزامية وbadge مفردة، مع حفظ أسعار الخيارات الأصلية
        const prevGroups = {}; (d.addonGroups || []).forEach((g) => { prevGroups[g.name] = g; });
        d.addonGroups = d.options.map((g) => ({ name: g.name,
          nameEn: (prevGroups[g.name] || {}).nameEn || '', nameUr: (prevGroups[g.name] || {}).nameUr || '',
          required: prevGroups[g.name] ? !!prevGroups[g.name].required : true,
          choices: g.choices.map((name) => { const old = ((prevGroups[g.name] || {}).choices || []).find((c) => (typeof c === 'string' ? c : c.name) === name);
            return { name, nameEn: old && typeof old === 'object' ? old.nameEn || '' : '', nameUr: old && typeof old === 'object' ? old.nameUr || '' : '',
              price: old && typeof old === 'object' ? Number(old.price) || 0 : 0 }; }) }));
        if (!d.addonGroups.length) delete d.addonGroups;
        delete d.options;
        d.badge = d.badges[0] || ''; delete d.badges;
        if (isNew) {
          d.order = menu.products.filter((x) => x.categoryId === d.categoryId).length + 1;
          menu.products.push(d);
        } else { Object.keys(p).forEach((k) => delete p[k]); Object.assign(p, d); }
        normalize(); dirty(); s.close(); ZQ.toast('تم حفظ «' + d.name + '»', 'ok');
        if (view === 'menu') renderMenuList();
      };
      if ($('#pdel', box)) $('#pdel', box).onclick = async () => {
        if (!(await ZQ.ask('حذف «' + p.name + '» نهائيًا؟', { yes: 'احذف', danger: true, icon: '🗑️' }))) return;
        menu.products = menu.products.filter((x) => x !== p); dirty(); s.close(); renderMenuList();
      };
    }
    ZQ.library.load().then(() => { if (!d.image && !$('#pn', box).value) return; });
    draw();
  }
  function pickLibrary(d, cb) {
    const items = ZQ.library.items || [];
    const sug = ZQ.library.match(d.name).map((x) => x.id);
    const sorted = items.slice().sort((a, b) => (sug.indexOf(a.id) === -1 ? 99 : sug.indexOf(a.id)) - (sug.indexOf(b.id) === -1 ? 99 : sug.indexOf(b.id)));
    const s = ZQ.openSheet('<h2 class="t">مكتبة الصور</h2><p class="hint" style="padding:0 0 12px">' + (sug.length ? 'المقترحة مطابقة لاسم «' + esc(d.name) + '»' : 'اختر الصورة الأقرب للمنتج') + '</p><div class="libgrid">' +
      sorted.map((it) => '<button type="button" data-f="' + esc(it.file) + '" class="' + (sug.includes(it.id) ? 'sug' : '') + '" aria-label="' + esc(it.match[0]) + '"><img src="' + esc(it.file) + '" alt="' + esc(it.match[0]) + '" loading="lazy"></button>').join('') + '</div>');
    $$('.libgrid button', s.body).forEach((b) => b.onclick = () => { cb(b.dataset.f); s.close(); });
  }

  /* ───────── المظهر ───────── */
  function vIdentity() {
    const cur = String(store.primaryColor || '').toLowerCase();
    V().innerHTML = '<h2 class="vt">الهوية والطباعة</h2><p class="sub" style="margin:-6px 2px 14px;color:var(--muted);font-size:13px">كل ما يراه الزبون والمطبوعات من مكان واحد: اللون والخط والشعار والمنيو الورقية وباركود QR، وتُحفظ تلقائيًا</p><div class="look"><div>' +
      '<div class="acard"><h3>🎨 لون القالب</h3><p class="sub">ألوان جاهزة مناسبة لكل نشاط، أو اختر لونك</p><div class="swatches">' +
      ZQ.PRESETS.map((p) => '<button class="swb' + (store.colorPreset === p.id && cur === p.primary.toLowerCase() ? ' on' : '') + '" data-pre="' + p.id + '" type="button"><span class="dot" style="background:' + p.primary + (p.accent ? ';box-shadow:inset -12px 0 0 ' + p.accent : '') + '"></span><span><b>' + p.name + '</b><small>' + p.hint + '</small></span></button>').join('') + '</div>' +
      '<div class="custom-c"><input type="color" id="cc" value="' + esc(/^#[0-9a-f]{6}$/i.test(store.primaryColor || '') ? store.primaryColor : '#5B6B4C') + '" aria-label="منتقي اللون"><input class="inp" id="ch" value="' + esc(store.primaryColor || '') + '" maxlength="7" aria-label="كود اللون"><span style="font-size:13px;color:var(--muted);font-weight:600">لون حر</span></div><div id="ctr"></div></div>' +
      '<div class="acard"><h3>🧩 طابع الجهة</h3><p class="sub">يغيّر تخطيط المنيو فقط، والقالب واحد</p><div class="themes">' +
      ZQ.THEMES.map((t) => '<button class="thb' + (store.theme === t.id ? ' on' : '') + '" data-th="' + t.id + '" type="button"><span class="te">' + t.icon + '</span><b>' + t.name + '</b><small>' + t.desc + '</small></button>').join('') + '</div></div>' +
      '<div class="acard"><h3>🔤 الخط</h3><p class="sub">خط واحد في كل التصميم</p><div style="display:flex;gap:8px"><button class="fontb' + (store.font !== 'cairo' ? ' on' : '') + '" data-fn="tajawal" style="font-family:Tajawal">تجوال Tajawal</button><button class="fontb' + (store.font === 'cairo' ? ' on' : '') + '" data-fn="cairo" style="font-family:Cairo">القاهرة Cairo</button></div></div>' +
      '<div class="acard"><h3>🏷️ الاسم والشعار</h3><label class="field"><span>اسم المحل</span><input class="inp" id="stName" value="' + esc(store.name || '') + '" maxlength="60"></label><label class="field"><span>الوصف المختصر</span><input class="inp" id="stTag" value="' + esc(store.tagline || '') + '" maxlength="120"></label><div class="imgbox"><div class="iv" style="width:82px;border-radius:22px">' + (store.logoImage ? '<img src="' + esc(store.logoImage) + '" alt="">' : esc(store.logo || '🍽️')) + '</div><div class="ia">' +
      '<label class="field" style="margin:0"><span>رمز تعبيري</span><input class="inp" id="lgE" value="' + esc(store.logo || '') + '" maxlength="4" style="max-width:90px;text-align:center;font-size:22px"></label>' +
      '<div class="btnrow"><label class="btn sm soft" style="cursor:pointer">📷 رفع شعار<input type="file" accept="image/*" id="lgF" hidden></label>' + (store.logoImage ? '<button class="btn sm ghost" id="lgR" style="color:var(--bad)">إزالة الصورة</button>' : '') + '</div></div></div></div>' +
      printCardHTML() + qrCardHTML() + backupCardHTML() + '</div><div class="mockcol"><div class="mockframe"><div class="mock" id="mock"></div></div><p class="hint" style="text-align:center;margin-top:8px">معاينة حية</p></div></div>';
    const setColor = (hex, preset) => { store.primaryColor = hex; store.colorPreset = preset || 'custom'; dirty(); refreshLook(); };
    $$('[data-pre]').forEach((b) => b.onclick = () => { const p = ZQ.PRESETS.find((x) => x.id === b.dataset.pre); setColor(p.primary, p.id); vIdentity(); });
    $('#cc').oninput = (e) => { $('#ch').value = e.target.value.toUpperCase(); setColor(e.target.value.toUpperCase()); $$('.swb').forEach((x) => x.classList.remove('on')); };
    $('#ch').oninput = (e) => { const v = e.target.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { $('#cc').value = v; setColor(v.toUpperCase()); $$('.swb').forEach((x) => x.classList.remove('on')); } };
    $$('[data-th]').forEach((b) => b.onclick = () => { store.theme = b.dataset.th; dirty(); $$('[data-th]').forEach((x) => x.classList.toggle('on', x === b)); refreshLook(); });
    $$('[data-fn]').forEach((b) => b.onclick = () => { store.font = b.dataset.fn; dirty(); $$('[data-fn]').forEach((x) => x.classList.toggle('on', x === b)); refreshLook(); });
    $('#lgE').oninput = (e) => { store.logo = e.target.value.trim() || '🍽️'; dirty(); refreshLook(); };
    $('#lgF').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { store.logoImage = await ZQ.api.uploadImage(await ZQ.resizeImage(f, 400)); dirty(); ZQ.toast('تم رفع الشعار', 'ok'); } catch (er) { ZQ.toast(er.message, 'err'); }
      vIdentity();
    };
    if ($('#lgR')) $('#lgR').onclick = () => { store.logoImage = ''; dirty(); vIdentity(); };
    $('#stName').oninput = (e) => { store.name = e.target.value; $('#tname').textContent = store.name || 'متجري'; dirty(); refreshLook(); };
    $('#stTag').oninput = (e) => { store.tagline = e.target.value; dirty(); refreshLook(); };
    bindIdentityCards();
    refreshLook();
  }
  function refreshLook() {
    const raw = store.primaryColor || '#5B6B4C';
    const fixed = ZQ.ensureContrast(raw);
    const ratio = ZQ.contrast(raw);
    const ctr = $('#ctr');
    if (ctr) ctr.innerHTML = ratio >= 4.5 ? '<div class="ctr good">✓ تباين ممتاز مع الأبيض (' + ratio.toFixed(1) + ':1) والنص واضح</div>'
      : '<div class="ctr bad">⚠️ اللون فاتح على النص الأبيض (' + ratio.toFixed(1) + ':1). سيُعرض أغمق تلقائيًا بلون <b dir="ltr">' + fixed.toUpperCase() + '</b> <span class="sw" style="display:inline-block;vertical-align:middle;background:' + fixed + '"></span> <button class="btn sm ghost" id="usefix" type="button">اعتمده</button></div>';
    if ($('#usefix')) $('#usefix').onclick = () => { store.primaryColor = fixed.toUpperCase(); dirty(); vIdentity(); };
    ZQ.applyStore(store); document.documentElement.removeAttribute('data-theme');
    const m = $('#mock'); if (!m) return;
    ZQ.applyStore(store, m);
    const ps = menu.products.filter((p) => !p.hidden).sort(sortBy).slice(0, 4);
    const cats = menu.categories.slice().sort(sortBy).slice(0, 3);
    m.innerHTML = '<header class="hero"><div class="hero-in"><div class="logo">' + (store.logoImage ? '<img src="' + esc(store.logoImage) + '" alt="">' : esc(store.logo || '🍽️')) + '</div><div><h1>' + esc(store.name || 'اسم المحل') + '</h1><p class="tag">' + esc(store.tagline || '') + '</p></div></div><div class="hero-meta"><span class="chip"><span class="dot"></span>مفتوح الآن</span></div></header>' +
      '<div class="bar"><div class="bar-in"><div class="search"><input placeholder="ابحث عن صنف…" tabindex="-1"></div><nav class="cats">' + cats.map((c, i) => '<span class="cat' + (i ? '' : ' on') + '">' + esc(c.icon) + ' ' + esc(c.name) + '</span>').join('') + '</nav></div></div>' +
      '<main><div class="grid">' + ps.map((p) => '<div class="card"><div class="ph"><div class="em">' + esc(p.emoji || '🍽️') + '</div>' + (p.image ? '<img class="ld" src="' + esc(p.image) + '" alt="">' : '') + '<div class="badges">' + ((p.badges || []).includes('popular') ? '<span class="bdg pop">الأكثر طلبًا</span>' : '') + '</div></div><div class="bd"><h3>' + esc(p.name) + '</h3><p class="ds">' + esc(p.desc || '') + '</p><div class="ft"><span class="price">' + (P.minPrice(p) == null ? '—' : ZQ.money(P.minPrice(p), store)) + '</span><span class="add">+</span></div></div></div>').join('') + '</div></main>' +
      '<div class="cartbar in"><button tabindex="-1"><span class="cnt">2</span><span>عرض السلة</span><span class="tot">' + ZQ.money(32, store) + '</span></button></div>';
    const tl = $('#tlogo'); if (tl) tl.innerHTML = store.logoImage ? '<img src="' + esc(store.logoImage) + '" alt="">' : esc(store.logo || '🍽️');
    refreshIdentityPreviews();
  }

  /* ───────── الإعدادات ───────── */
  function vSettings() {
    const ot = store.orderTypes, T = P.ORDER_TYPES;
    const sw = (k, on, title, sub) => '<div class="sw-row"><div class="grow"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><label class="tg"><input type="checkbox" data-k="' + k + '" data-t="bool" ' + (on ? 'checked' : '') + '><span></span></label></div>';
    const fld = (k, label, val, attrs) => '<label class="field"><span>' + label + '</span><input class="inp" data-k="' + k + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '></label>';
    V().innerHTML = '<h2 class="vt">الإعدادات</h2>' +
      '<div class="acard"><h3>🏪 بيانات المحل</h3>' + fld('name', 'اسم المحل', store.name, 'maxlength="60"') + fld('tagline', 'الوصف المختصر', store.tagline, 'maxlength="120"') +
      fld('whatsapp', 'واتساب المحل <small>(بالصيغة الدولية 9665xxxxxxxx)</small>', store.whatsapp, 'inputmode="numeric" maxlength="15" dir="ltr" style="text-align:right"') + '<div id="waw"></div>' +
      fld('location', 'رابط الموقع على الخرائط <small>(https://)</small>', store.location, 'dir="ltr" style="text-align:right" placeholder="https://maps.app.goo.gl/…"') +
      fld('hours', 'ساعات العمل', store.hours, 'maxlength="80" placeholder="يوميًا من 6 صباحًا إلى 12 ليلًا"') +
      '<label class="field"><span>ملاحظة للزبائن <small>(تظهر أعلى المنيو)</small></span><textarea class="inp" data-k="notice" maxlength="300" rows="2">' + esc(store.notice || '') + '</textarea></label>' +
      '<div class="grid2">' + fld('nameEn', 'اسم المحل بالإنجليزية <small>(اختياري)</small>', store.nameEn, 'maxlength="60" dir="ltr" style="text-align:left"') +
      fld('nameUr', 'اسم المحل بالأردية <small>(اختياري)</small>', store.nameUr, 'maxlength="60"') + '</div>' +
      '<div class="grid2">' + fld('taglineEn', 'الوصف المختصر بالإنجليزية', store.taglineEn, 'maxlength="120" dir="ltr" style="text-align:left"') +
      fld('taglineUr', 'الوصف المختصر بالأردية', store.taglineUr, 'maxlength="120"') + '</div></div>' +
      '<div class="acard"><h3>🌐 لغات المنيو</h3><p class="sub">العربية هي الافتراضية دائمًا، والمبدّل صغير هادئ بجانب الشعار. الزبون يختار لغته وتُحفظ في جواله، ورابط ?lang=en أو ?lang=ur يفتح لغة محددة.</p>' +
      sw('languages.en', store.languages.en !== false, 'English — الإنجليزية', 'واجهة وفاتورة وطلب واتساب بالإنجليزية') +
      sw('languages.ur', store.languages.ur !== false, 'اردو — الأردية', 'واجهة وفاتورة وطلب واتساب بالأردية') + '</div>' +
      '<div class="acard"><h3>🟢 حالة المتجر</h3>' + sw('isOpen', store.isOpen !== false, 'المتجر مفتوح', 'عند الإغلاق يتصفح الزبون ولا يرسل طلبات') + '</div>' +
      '<div class="acard"><h3>🧾 أنواع الطلب</h3><p class="sub">ما تطفئه يختفي تمامًا من صفحة الزبون</p>' +
      sw('orderTypes.pickup', ot.pickup, T.pickup.icon + ' ' + T.pickup.label, 'الاسم والجوال') +
      sw('orderTypes.curbside', ot.curbside, T.curbside.icon + ' الاستلام في السيارة', 'الماركة والموديل واللون واللوحة وزر «وصلت»') +
      (ot.curbside ? fld('curbsideNote', 'تعليمات الاستلام في السيارة', store.curbsideNote, 'maxlength="140" placeholder="اركن أمام المحل واضغط «وصلت»"') : '') +
      sw('orderTypes.dinein', ot.dinein, T.dinein.icon + ' ' + T.dinein.label, 'بالاسم فقط بلا رقم طاولة') +
      sw('orderTypes.tables', ot.tables, T.tables.icon + ' طلب من الطاولة', 'رقم الطاولة من رمز QR على كل طاولة') +
      (ot.tables ? fld('tables.count', 'عدد الطاولات', store.tables.count || 10, 'inputmode="numeric" data-t="int" maxlength="3"') +
        '<label class="field"><span>أسماء الطاولات <small>(اختياري، اسم في كل سطر: السطر الأول لطاولة 1، وهكذا. الرقم يبقى هوية الرابط والطلب)</small></span>' +
        '<textarea class="inp" id="tblNames" maxlength="7000" rows="4" placeholder="الواجهة (سطر لكل طاولة)">' + esc((store.tables.names || []).join('\n')) + '</textarea></label>' +
        '<p class="sub">بطاقات QR لكل طاولة تُطبع من «الهوية والطباعة» ← بطاقات طاولات، ورابط كل بطاقة ينتهي بـ ?table=رقمها.</p>' : '') +
      sw('orderTypes.delivery', ot.delivery, T.delivery.icon + ' ' + T.delivery.label, 'الاسم والجوال والعنوان') +
      (ot.delivery ? '<div class="grid2" style="margin-top:8px">' + fld('deliveryFee', 'رسوم التوصيل', store.deliveryFee || 0, 'inputmode="decimal" data-t="num"') + fld('minOrder', 'الحد الأدنى للتوصيل', store.minOrder || 0, 'inputmode="decimal" data-t="num"') + '</div>' : '') +
      '</div>' +
      '<div class="acard"><h3>💳 الدفع والضريبة والفاتورة</h3>' + sw('paymentMethods.cash', store.paymentMethods.cash, 'كاش 💵', 'عند الاستلام') + sw('paymentMethods.card', store.paymentMethods.card, 'شبكة 💳', 'عند الاستلام') +
      fld('vatNumber', 'الرقم الضريبي <small>(اختياري، 15 رقمًا؛ بدونه تسمى إيصال طلب)</small>', store.vatNumber || '', 'inputmode="numeric" maxlength="15" dir="ltr" style="text-align:right" placeholder="3101xxxxxxxxx03"') +
      '<div class="grid2">' + fld('vatRate', 'نسبة الضريبة %', store.vatRate == null ? 15 : store.vatRate, 'inputmode="decimal" data-t="num" maxlength="5"') + '</div>' +
      sw('pricesIncludeVat', P.pricesIncludeVat(store), 'الأسعار شاملة الضريبة', 'عند الإيقاف تُضاف الضريبة في السلة والفاتورة') +
      sw('invoiceEnabled', store.invoiceEnabled !== false, 'إصدار فاتورة للزبون', 'تظهر أزرار تحميلها ومشاركتها بعد اعتماد الطلب') +
      sw('invoiceAutoDownload', store.invoiceAutoDownload !== false, 'تحميل الفاتورة تلقائيًا', 'تُحمَّل عند الزبون فور اعتماد طلبه') +
      '<label class="field"><span>عرض طابعة الفواتير الحرارية</span><select class="inp" data-k="invoiceThermalWidth" data-t="int"><option value="80"' + (Number(store.invoiceThermalWidth) === 58 ? '' : ' selected') + '>80mm (الأشيع)</option><option value="58"' + (Number(store.invoiceThermalWidth) === 58 ? ' selected' : '') + '>58mm</option></select></label></div>' +
      '<div class="acard"><h3>🏷️ كوبونات الخصم</h3><div id="cps"></div><button class="btn sm soft" id="cpa" type="button">+ كوبون جديد</button></div>' +
      '<div class="acard"><h3>🔐 الرقم السري</h3><form id="pinf">' + pinFormHTML(false) + '</form></div>' +
      '<button class="btn ghost block" id="lo" type="button">🚪 تسجيل الخروج</button>';
    $$('[data-k]').forEach((el) => {
      const ev = el.type === 'checkbox' ? 'change' : 'input';
      el.addEventListener(ev, () => {
        const t = el.dataset.t;
        let v = t === 'bool' ? el.checked : el.value;
        if (t === 'num') v = Math.max(0, Number(String(v).replace(/[^\d.]/g, '')) || 0);
        if (t === 'int') v = Math.max(0, parseInt(v, 10) || 0);
        if (el.dataset.k === 'whatsapp') { v = String(v).replace(/\D/g, ''); waWarn(v); }
        if (el.dataset.k === 'vatNumber') { v = String(v).replace(/\D/g, '').slice(0, 15); el.value = v; }
        if (el.dataset.k === 'vatRate') v = Math.min(100, v);
        if (el.dataset.k === 'pricesIncludeVat') store.vatIncluded = v;
        setPath(store, el.dataset.k, v);
        if (el.dataset.k === 'name') $('#tname').textContent = v || 'متجري';
        if (el.dataset.k === 'tables.count') { v = Math.min(200, v); store.tables.count = v; }
        if (el.dataset.k === 'orderTypes.tables' && v && !store.tables.count) store.tables.count = 10;
        dirty();
        if (el.dataset.k.startsWith('orderTypes.')) { if (!P.enabledTypes(store).length) ZQ.toast('تنبيه: لا يوجد أي نوع طلب مفعّل', 'err'); vSettingsKeep(); }
        if (el.dataset.k.startsWith('paymentMethods.') && !P.enabledPayments(store).length) ZQ.toast('تنبيه: فعّل طريقة دفع واحدة على الأقل', 'err');
      });
    });
    waWarn(store.whatsapp);
    const tblN = $('#tblNames');
    if (tblN) tblN.oninput = ZQ.debounce(() => {
      store.tables.names = tblN.value.split('\n').slice(0, 200).map((x) => x.trim().slice(0, 30));
      while (store.tables.names.length && !store.tables.names[store.tables.names.length - 1]) store.tables.names.pop();
      if (store.tables.names.length > store.tables.count) store.tables.count = store.tables.names.length;
      dirty();
    }, 400);
    renderCoupons();
    $('#cpa').onclick = () => { store.coupons.push({ code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0, active: true }); renderCoupons(); const r = $$('#cps .er'); $('input', r[r.length - 1]).focus(); };
    $('#pinf').onsubmit = (e) => { e.preventDefault(); doChangePin($('#pinf'), null, () => { vSettings(); }); };
    $('#lo').onclick = async () => { if (await ZQ.ask('تسجيل الخروج من هذا الجهاز؟', { yes: 'خروج' })) { await saveNow(); stopPolling(); ZQ.api.clearToken(); location.reload(); } };
  }
  function vSettingsKeep() { const y = scrollY; vSettings(); scrollTo(0, y); }
  function waWarn(v) {
    const el = $('#waw'); if (!el) return;
    v = String(v || '');
    el.innerHTML = !v || v === '966500000000' ? '<div class="ctr bad" style="margin:-6px 0 12px">⚠️ اكتب رقم واتساب المحل الحقيقي، فالطلبات تُرسل إليه</div>'
      : !/^9665\d{8}$/.test(v) ? '<div class="ctr bad" style="margin:-6px 0 12px">تأكد من الصيغة: 966 ثم الرقم بدون الصفر، مثل 966512345678</div>' : '';
  }
  function setPath(o, path, v) { const ks = path.split('.'); const last = ks.pop(); ks.forEach((k) => { o[k] = o[k] || {}; o = o[k]; }); o[last] = v; }
  function renderCoupons() {
    const box = $('#cps');
    if (!store.coupons.length) { box.innerHTML = '<p class="hint" style="padding:0 0 10px">لا كوبونات. أضف كودًا من اختيارك لخصم تحدده، ولا يوجد كوبون فعّال افتراضيًا.</p>'; return; }
    box.innerHTML = store.coupons.map((c, i) => '<div class="acard" style="background:var(--bg);box-shadow:none;padding:12px" data-i="' + i + '"><div class="er" style="display:flex;gap:8px;align-items:center;margin-bottom:8px">' +
      '<input class="inp" data-c="code" value="' + esc(c.code) + '" placeholder="الكود" maxlength="30" style="text-transform:uppercase;letter-spacing:1px;font-weight:800;direction:ltr;text-align:center">' +
      '<label class="tg" title="فعّال"><input type="checkbox" data-c="active" ' + (c.active !== false ? 'checked' : '') + '><span></span></label><button class="x" data-cx type="button" aria-label="حذف" style="flex:none;width:40px;height:40px;border-radius:11px;border:0;background:var(--bad-soft);color:var(--bad)">✕</button></div>' +
      '<div class="grid2 st" style="grid-template-columns:1fr 1fr"><label class="field"><span>النوع</span><select class="inp" data-c="type"><option value="percent"' + (c.type !== 'fixed' ? ' selected' : '') + '>نسبة %</option><option value="fixed"' + (c.type === 'fixed' ? ' selected' : '') + '>مبلغ ثابت</option></select></label>' +
      '<label class="field"><span>القيمة</span><input class="inp" data-c="value" inputmode="decimal" value="' + (c.value || 0) + '"></label>' +
      '<label class="field"><span>الحد الأدنى للطلب</span><input class="inp" data-c="minOrder" inputmode="decimal" value="' + (c.minOrder || 0) + '"></label>' +
      '<label class="field"><span>أقصى خصم <small>(0 = بلا حد)</small></span><input class="inp" data-c="maxDiscount" inputmode="decimal" value="' + (c.maxDiscount || 0) + '"></label></div></div>').join('');
    $$('#cps [data-i]').forEach((row) => {
      const c = store.coupons[Number(row.dataset.i)];
      $$('[data-c]', row).forEach((el) => el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
        const k = el.dataset.c;
        if (k === 'active') c.active = el.checked;
        else if (k === 'type') c.type = el.value;
        else if (k === 'code') { c.code = el.value.toUpperCase().replace(/\s/g, ''); el.value = c.code; }
        else c[k] = Math.max(0, Number(el.value) || 0);
        const dup = store.coupons.filter((x) => x.code && x.code === c.code).length > 1;
        if (dup) ZQ.toast('هذا الكود مكرر', 'err');
        dirty();
      }));
      $('[data-cx]', row).onclick = async () => { if (!(await ZQ.ask('حذف الكوبون ' + (c.code || '') + '؟', { yes: 'احذف', danger: true }))) return; store.coupons.splice(Number(row.dataset.i), 1); dirty(); renderCoupons(); };
    });
  }

  /* ───────── الهوية والطباعة: الورقية وQR والنسخ الاحتياطي ───────── */
  const seg = (attr, opts, cur) => '<div class="seg" role="group">' + opts.map((o) =>
    '<button type="button" class="segb' + (String(cur) === String(o[0]) ? ' on' : '') + '" data-' + attr + '="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  const tgl = (id, on, title, sub) => '<div class="sw-row"><div class="grow"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') +
    '</div><label class="tg"><input type="checkbox" id="' + id + '" ' + (on ? 'checked' : '') + '><span></span></label></div>';

  function printCardHTML() {
    const ps = store.print;
    return '<div class="acard"><h3>🖨️ المنيو الورقية</h3><p class="sub">تتولد دائمًا من بيانات المنيو الحالية، فأي تعديل أسعار أو منتجات ينعكس عليها فورًا</p>' +
      '<label class="field"><span>قالب الورقية</span></label>' +
      seg('pf', [['a4', '📄 A4'], ['a5', '📃 A5'], ['fold', '🗂️ مطوية']], ps.format) +
      '<label class="field" style="margin-top:12px"><span>عدد الأعمدة</span></label>' +
      seg('pc', [[0, 'تلقائي'], [1, 'عمود'], [2, 'عمودان'], [3, 'ثلاثة']], ps.columns) +
      tgl('pImg', ps.showImages, 'إظهار صور المنتجات', 'صور صغيرة بجانب كل صنف') +
      tgl('pCal', ps.showCalories, 'إظهار السعرات', '') +
      tgl('pPrice', ps.showPrices, 'إظهار الأسعار', 'أطفئه لمنيو عرض بلا أسعار') +
      '<p class="sub" style="margin:12px 0 6px">معاينة حية</p><div class="pprev" id="pprev"></div>' +
      '<div class="btnrow" style="margin-top:12px"><button class="btn soft" id="pPrint" type="button">🖨️ طباعة / حفظ PDF</button>' +
      '<a class="btn ghost" id="pOpen" href="print.html?f=' + ps.format + '" target="_blank" rel="noopener">فتح صفحة الورقية</a></div></div>';
  }
  function qrCardHTML() {
    const q = store.qr;
    return '<div class="acard"><h3>📱 الباركود QR</h3><p class="sub">رابط المنيو ونوع اللوحة ونص الدعوة ولون الرمز، كلها من هنا</p>' +
      '<div class="qrwrap"><div class="qrbox" id="qr"></div><div class="qrinfo"><code id="qurl"></code>' +
      '<label class="field"><span>رابط المنيو النهائي <small>(اتركه فارغًا لاستعمال رابط الموقع الحالي)</small></span>' +
      '<input class="inp" id="surl" value="' + esc(store.siteUrl || '') + '" placeholder="https://…" dir="ltr"></label>' +
      '<div class="btnrow"><button class="btn sm soft" id="qsvg" type="button">⬇️ SVG</button><button class="btn sm soft" id="qpng" type="button">⬇️ PNG</button>' +
      '<button class="btn sm ghost" id="qcp" type="button">نسخ الرابط</button></div></div></div>' +
      '<label class="field" style="margin-top:14px"><span>نوع اللوحة</span></label>' +
      seg('qk', [['cashier', '🧾 لوحة كاشير A5'], ['table', '🍽️ بطاقات طاولات'], ['sticker', '🔖 ملصقات 7×7']], q.kind) +
      tgl('qTablesOn', !!store.orderTypes.tables, '🍽️ تفعيل طلب الطاولات بـ QR', 'الزبون يمسح بطاقة طاولته فيثبت طلبه عليها، مع زرّي نادل وحساب') +
      '<div class="grid2" style="margin-top:12px"><label class="field"><span>عدد الطاولات <small>(لبطاقات الطاولات)</small></span>' +
      '<input class="inp" id="qTables" inputmode="numeric" maxlength="3" value="' + (store.tables.count || 0) + '"></label>' +
      '<label class="field"><span>لون الرمز</span></label>' + seg('qc', [['brand', '🎨 لون المحل'], ['black', '⬛ أسود']], q.colorMode) + '</div>' +
      '<label class="field" style="margin-top:12px"><span>نص الدعوة على اللوحة <small>(فارغ = نص تلقائي حسب أنواع الطلب)</small></span>' +
      '<textarea class="inp" id="qInvite" maxlength="120" rows="2" placeholder="اطلب من جوالك واستلم بدون انتظار">' + esc(q.invite || '') + '</textarea></label>' +
      ((store.tables.names || []).some(Boolean) ? '<p class="sub">أسماء الطاولات: ' + esc(P.tableList(store).filter((x) => x.name).map((x) => x.display).join('، ')) + ' — تُعدَّل من الإعدادات ← أنواع الطلب</p>' : '<p class="sub">أسماء الطاولات اختيارية وتُكتب من الإعدادات ← أنواع الطلب</p>') +
      '<p class="sub" style="margin:12px 0 6px">معاينة اللوحة</p><div class="sprev" id="sprev"></div>' +
      '<div class="btnrow" style="margin-top:12px"><button class="btn soft" id="qPrint" type="button">🖨️ طباعة اللوحة / حفظ PDF</button>' +
      '<a class="btn ghost" id="qOpen" href="sign.html?k=' + q.kind + '" target="_blank" rel="noopener">فتح صفحة اللوحات</a></div></div>';
  }
  function backupCardHTML() {
    return '<div class="acard"><h3>💾 النسخ الاحتياطي والتنبيهات</h3><p class="sub">ملف واحد فيه المنيو والطلبات، احفظه عندك كل فترة</p>' +
      '<div class="btnrow"><button class="btn soft" id="bk" type="button">⬇️ تنزيل نسخة احتياطية</button>' +
      '<button class="btn ghost" id="ar" type="button">🗄️ أرشفة الطلبات الأقدم من شهر</button></div>' +
      '<div class="sw-row" style="margin-top:8px"><div class="grow"><b>صوت الطلبات الجديدة</b><small>اترك اللوحة مفتوحة على جهاز الكاشير</small></div>' +
      '<label class="tg"><input type="checkbox" id="sndt" ' + (LS.get('zq_sound', true) !== false ? 'checked' : '') + '><span></span></label></div>' +
      '<button class="btn sm ghost" id="tst" type="button">▶️ تجربة الصوت</button>' +
      '<p class="hint" style="text-align:center;margin-top:12px">قالب ZARRAQAI • الإصدار ' + VERSION + '</p></div>';
  }
  const dlFile = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  const qrNow = () => ZQ.qrSVG(ZQ.siteUrl(store), { ecc: 'H', margin: 4, color: ZQ.qrInk(store) });

  function bindIdentityCards() {
    const ps = store.print, q = store.qr;
    $$('[data-pf]').forEach((b) => b.onclick = () => { ps.format = b.dataset.pf; dirty(); $$('[data-pf]').forEach((x) => x.classList.toggle('on', x === b)); $('#pOpen').href = 'print.html?f=' + ps.format; refreshIdentityPreviews(); });
    $$('[data-pc]').forEach((b) => b.onclick = () => { ps.columns = Number(b.dataset.pc); dirty(); $$('[data-pc]').forEach((x) => x.classList.toggle('on', x === b)); refreshIdentityPreviews(); });
    const bindTgl = (id, key) => { const el = $(id); if (el) el.onchange = () => { ps[key] = el.checked; dirty(); refreshIdentityPreviews(); }; };
    bindTgl('#pImg', 'showImages'); bindTgl('#pCal', 'showCalories'); bindTgl('#pPrice', 'showPrices');
    $('#pPrint').onclick = () => printWindow(paperHTML(true), ps.format === 'fold' ? 'A4 landscape' : ps.format.toUpperCase());
    $$('[data-qk]').forEach((b) => b.onclick = () => { q.kind = b.dataset.qk; dirty(); $$('[data-qk]').forEach((x) => x.classList.toggle('on', x === b)); $('#qOpen').href = 'sign.html?k=' + q.kind; refreshIdentityPreviews(); });
    $$('[data-qc]').forEach((b) => b.onclick = () => { q.colorMode = b.dataset.qc; dirty(); $$('[data-qc]').forEach((x) => x.classList.toggle('on', x === b)); refreshIdentityPreviews(); });
    $('#qTables').oninput = (e) => { store.tables.count = Math.min(200, Math.max(0, parseInt(e.target.value, 10) || 0)); dirty(); refreshIdentityPreviews(); };
    const qto = $('#qTablesOn');
    if (qto) qto.onchange = () => { store.orderTypes.tables = qto.checked; if (qto.checked && !store.tables.count) { store.tables.count = 10; $('#qTables').value = 10; } dirty(); refreshIdentityPreviews(); };
    $('#qInvite').oninput = ZQ.debounce((e) => { q.invite = e.target.value; dirty(); refreshIdentityPreviews(); }, 300);
    $('#surl').oninput = ZQ.debounce(() => {
      const v = $('#surl').value.trim();
      if (v && !/^https:\/\//.test(v)) return ZQ.toast('الرابط يبدأ بـ https://', 'err');
      store.siteUrl = v; dirty(); refreshIdentityPreviews();
    }, 400);
    $('#qsvg').onclick = () => dlFile(new Blob([qrNow()], { type: 'image/svg+xml' }), 'menu-qr.svg');
    $('#qpng').onclick = () => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 2000; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 2000, 2000); c.toBlob((b) => dlFile(b, 'menu-qr.png'), 'image/png'); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrNow());
    };
    $('#qcp').onclick = async () => { try { await navigator.clipboard.writeText(ZQ.siteUrl(store)); ZQ.toast('تم نسخ الرابط', 'ok'); } catch (e) { ZQ.toast('انسخه يدويًا: ' + ZQ.siteUrl(store)); } };
    $('#qPrint').onclick = () => printWindow(signHTML(true), q.kind === 'cashier' ? 'A5' : q.kind === 'table' ? '100mm 150mm' : 'A4');
    $('#bk').onclick = async () => { try { await saveNow(); dlFile(await ZQ.api.backup(), 'zarraqai-backup-' + new Date().toISOString().slice(0, 10) + '.json'); ZQ.toast('تم تنزيل النسخة', 'ok'); } catch (e) { ZQ.toast(e.message, 'err'); } };
    $('#ar').onclick = async () => {
      if (!(await ZQ.ask('نقل الطلبات الأقدم من 30 يومًا إلى الأرشيف؟ تبقى محفوظة في النسخة الاحتياطية.', { yes: 'أرشف' }))) return;
      try { const r = await ZQ.api.archive(); ZQ.toast(r.moved ? 'أُرشف ' + r.moved + ' طلب' : 'لا طلبات أقدم من شهر', 'ok'); rev = ''; poll(true); } catch (e) { ZQ.toast(e.message, 'err'); }
    };
    $('#sndt').onchange = (e) => { LS.set('zq_sound', e.target.checked); };
    $('#tst').onclick = () => { unlockAudio(); const prev = LS.get('zq_sound', true); LS.set('zq_sound', true); beep('new'); LS.set('zq_sound', prev); };
  }

  /* معاينات حية داخل اللوحة، تُبنى من بيانات المنيو الحالية */
  function refreshIdentityPreviews() {
    const pp = $('#pprev'); if (pp) pp.innerHTML = paperHTML(false);
    const sp = $('#sprev'); if (sp) sp.innerHTML = signHTML(false);
    const qb = $('#qr'); if (qb) qb.innerHTML = qrNow();
    const qu = $('#qurl'); if (qu) qu.textContent = ZQ.siteUrl(store);
  }
  function paperHTML(full) {
    const ps = store.print, s = store;
    const cats = menu.categories.filter((c) => !c.hidden).sort(sortBy);
    const prods = menu.products.filter((p) => !p.hidden).sort(sortBy);
    const cols = ps.columns > 0 ? ps.columns : (ps.format === 'a5' ? (prods.length > 8 ? 2 : 1) : ps.format === 'fold' ? 2 : (prods.length <= 10 ? 1 : prods.length <= 34 ? 2 : 3));
    const item = (p) => {
      const mp = P.minPrice(p);
      const price = !ps.showPrices ? '' : mp === null ? '<span class="pp-ask">اسأل عن السعر</span>' : '<b>' + ((p.sizes || []).length > 1 ? 'من ' : '') + P.fmt(mp) + ' ' + esc(s.currency || 'ر.س') + '</b>';
      const sizes = (p.sizes || []).length > 1 ? '<div class="pp-d">' + p.sizes.map((z) => esc(z.name) + (ps.showPrices ? ' ' + P.fmt(z.price) : '')).join(' • ') + '</div>' : '';
      return '<div class="pp-i">' + (ps.showImages && p.image ? '<img src="' + esc(p.image) + '" alt="">' : '') +
        '<div class="pp-b"><div class="pp-r"><span>' + esc(p.name) + '</span><span class="pp-dots"></span>' + price + '</div>' +
        (p.desc ? '<div class="pp-d">' + esc(p.desc) + '</div>' : '') +
        (ps.showCalories && p.calories ? '<div class="pp-d pp-cal">' + esc(p.calories) + ' سعرة</div>' : '') + sizes + '</div></div>';
    };
    const body = cats.map((c) => { const l = prods.filter((p) => p.categoryId === c.id); return l.length ? '<section class="pp-cat"><h4>' + esc(c.icon || '') + ' ' + esc(c.name) + '</h4>' + l.map(item).join('') + '</section>' : ''; }).join('');
    return '<div class="pp-page pp-' + ps.format + (full ? ' pp-full' : '') + '">' +
      '<header class="pp-h"><span class="pp-logo">' + (s.logoImage ? '<img src="' + esc(s.logoImage) + '" alt="">' : esc(s.logo || '🍽️')) + '</span>' +
      '<span class="pp-grow"><b>' + esc(s.name || 'اسم المحل') + '</b>' + (s.tagline ? '<small>' + esc(s.tagline) + '</small>' : '') + '</span>' +
      '<span class="pp-qr">' + ZQ.qrSVG(ZQ.siteUrl(s), { ecc: 'H', margin: 2, color: ZQ.qrInk(s) }) + '<small>اطلب من جوالك</small></span></header>' +
      '<div class="pp-cols" style="column-count:' + cols + '">' + body + '</div>' +
      '<footer class="pp-f"><span>' + (s.hours ? '🕒 ' + esc(s.hours) : '') + '</span>' + ZQ.footerHTML() + '</footer></div>';
  }
  function inviteText() {
    const inv = (store.qr.invite || '').trim();
    if (inv) return esc(inv).replace(/\n/g, '<br>');
    const t = store.orderTypes || {};
    if (t.curbside && !t.delivery) return 'اطلب وأنت في سيارتك 🚗<br>واستلم بدون نزول';
    if (t.tables) return 'امسح واطلب من طاولتك 🍽️';
    if (t.pickup) return 'اطلب من جوالك<br>واستلم بدون انتظار';
    return 'امسح الرمز وتصفّح المنيو';
  }
  function signHTML(full) {
    const s = store, q = store.qr, url = ZQ.siteUrl(s);
    const logo = s.logoImage ? '<img src="' + esc(s.logoImage) + '" alt="">' : esc(s.logo || '🍽️');
    if (q.kind === 'table') {
      const list = P.tableList(store);
      const card = (tb) => '<div class="sp-card"><header><b>' + esc(s.name || '') + '</b>' + (tb ? '<span class="sp-tn">طاولة ' + esc(tb.display) + '</span>' : '') + '</header>' +
        '<div class="sp-qr">' + ZQ.qrSVG(tb ? P.tableUrl(url, tb.no) : url, { ecc: 'H', margin: 4, color: ZQ.qrInk(s) }) + '</div>' +
        '<p>' + inviteText() + '</p>' + (tb ? '<code dir="ltr">' + esc(P.tableUrl(url, tb.no).replace(/^https:\/\//, '')) + '</code>' : '') + '<footer>' + ZQ.footerHTML() + '</footer></div>';
      return '<div class="sp-wrap' + (full ? ' sp-full' : '') + '">' + (full && list.length ? list.map(card).join('') : card(list[0] || null)) + '</div>' +
        (!full && list.length > 1 ? '<p class="hint" style="text-align:center">معاينة بطاقة واحدة، والطباعة تولّد ' + list.length + ' بطاقة لكل طاولة برابطها</p>' : '');
    }
    if (q.kind === 'sticker') {
      const one = '<div class="sp-st"><div class="sp-qr">' + ZQ.qrSVG(url, { ecc: 'H', margin: 3, color: ZQ.qrInk(s) }) + '</div><b>' + esc(s.name || '') + '</b><small>' + inviteText() + '</small></div>';
      return '<div class="sp-wrap sp-stick' + (full ? ' sp-full' : '') + '">' + Array(full ? 6 : 2).fill(one).join('') + '</div>';
    }
    return '<div class="sp-wrap' + (full ? ' sp-full' : '') + '"><div class="sp-card sp-cashier"><header><span class="sp-logo">' + logo + '</span><b>' + esc(s.name || '') + '</b></header>' +
      '<div class="sp-qr">' + qrNow() + '</div><p class="sp-cta">' + inviteText() + '</p>' +
      '<div class="sp-steps"><span>1 امسح</span><span>2 اختر</span><span>3 أرسل الطلب</span></div>' +
      '<code>' + esc(url.replace(/^https:\/\//, '').replace(/\/$/, '')) + '</code><footer>' + ZQ.footerHTML() + '</footer></div></div>';
  }
  function printWindow(html, pageSize) {
    const w = open('', '_blank');
    if (!w) return ZQ.toast('اسمح بالنوافذ المنبثقة للطباعة', 'err');
    const css = Array.from(document.styleSheets).map((sh) => { try { return Array.from(sh.cssRules).map((r) => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
    w.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>طباعة — ' + esc(store.name || '') + '</title><style>' + css +
      '@page{size:' + pageSize + ';margin:8mm}body{background:#fff;padding:0}.pp-page,.sp-card{box-shadow:none!important;margin:0 auto}' +
      '</style></head><body>' + html + '<script>addEventListener("load",()=>setTimeout(()=>print(),350))<\/script></body></html>');
    w.document.close();
    ZQ.applyStore(store, w.document.documentElement);
  }

  boot();
})();
