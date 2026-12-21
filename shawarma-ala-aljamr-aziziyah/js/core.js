/* ZARRAQAI — النواة المشتركة لواجهة الزبون واللوحة وصفحات الطباعة.
   ملف عادي (ليس module) حتى يعمل القالب بفتح الملف مباشرة في وضع المعاينة. */
(function (W) {
  'use strict';
  const P = W.ZQPricing;
  const ZQ = W.ZQ = W.ZQ || {};

  /* ───────── أدوات صغيرة ───────── */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(null, a), ms); }; };
  /* نطاق التخزين المحلي بمجلد المنيو: على GitHub Pages تتشارك كل المعاينات النطاق نفسه،
     فبدون النطاق تختلط بيانات محل بمحل آخر. على Netlify المجلد هو الجذر. */
  const SCOPE = location.pathname.replace(/[^/]*$/, '');
  const skey = (k) => (String(k).startsWith('zq_') ? 'zq:' + SCOPE + ':' + k : k);
  ZQ.scope = SCOPE;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(skey(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(skey(k), JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(skey(k)); } catch (e) { /* */ } }
  };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const reduceMotion = () => W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Object.assign(ZQ, { $, $$, esc, debounce, LS, uid, reduceMotion, P });

  /* ───────── اللغات: العربية افتراضيًا، اختيار الزبون محفوظ، ?lang=en|ur للمشاركة ───────── */
  ZQ.lang = 'ar';
  ZQ.t = (key, vars) => P.t(ZQ.lang, key, vars);
  ZQ.loc = (obj, field) => P.loc(obj, field, ZQ.lang);
  ZQ.dirOf = (lang) => (P.langOf(lang) === 'en' ? 'ltr' : 'rtl');
  ZQ.initLang = function (store) {
    const q = new URLSearchParams(location.search).get('lang');
    let lang = P.langOf(q || LS.get('zq_lang', 'ar'));
    if (!P.langEnabled(store, lang)) lang = 'ar';
    ZQ.lang = lang;
    if (q && P.langEnabled(store, q)) LS.set('zq_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = ZQ.dirOf(lang);
    return lang;
  };
  ZQ.setLang = function (lang, store) {
    lang = P.langEnabled(store, lang) ? P.langOf(lang) : 'ar';
    ZQ.lang = lang;
    LS.set('zq_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = ZQ.dirOf(lang);
    try {
      const u = new URL(location.href);
      if (lang === 'ar') u.searchParams.delete('lang'); else u.searchParams.set('lang', lang);
      history.replaceState(history.state, '', u);
    } catch (e) { /* */ }
    return lang;
  };
  /* مبدّل هادئ صغير بأسماء اللغات بلغاتها؛ يختفي إن أطفأ المحل اللغتين */
  ZQ.langSwitchHTML = function (store) {
    const langs = P.LANGS.filter((l) => P.langEnabled(store, l));
    if (langs.length < 2) return '';
    return '<div class="langsw" role="group" aria-label="Language / اللغة">' + langs.map((l) =>
      '<button type="button" data-lang="' + l + '" lang="' + l + '" aria-pressed="' + (ZQ.lang === l) + '" class="' + (ZQ.lang === l ? 'on' : '') + '">' + esc(P.LANG_NAMES[l]) + '</button>').join('') + '</div>';
  };
  ZQ.bindLangSwitch = function (root, store, onChange) {
    $$('.langsw [data-lang]', root || document).forEach((b) => b.onclick = () => {
      if (b.dataset.lang === ZQ.lang) return;
      ZQ.setLang(b.dataset.lang, store);
      if (onChange) onChange(ZQ.lang);
    });
  };

  ZQ.money = (n, store) => P.fmt(n) + ' <span class="cur">' + esc(P.currencyOf(store, ZQ.lang)) + '</span>';
  ZQ.moneyText = (n, store) => P.fmt(n) + ' ' + P.currencyOf(store, ZQ.lang);
  ZQ.timeAgo = (ts) => {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'الآن';
    const m = Math.round(s / 60); if (m < 60) return 'قبل ' + m + ' د';
    const h = Math.round(m / 60); if (h < 24) return 'قبل ' + h + ' س';
    return new Date(ts).toLocaleDateString('ar-SA-u-nu-latn', { day: 'numeric', month: 'short' });
  };
  ZQ.clock = (ts) => new Date(ts).toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
  ZQ.waLink = (phone, text) => 'https://wa.me/' + String(phone || '').replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : '');
  ZQ.saPhoneIntl = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('05')) d = '966' + d.slice(1); else if (d.startsWith('5') && d.length === 9) d = '966' + d; return d; };

  /* ───────── الألوان والطوابع والخطوط ───────── */
  ZQ.PRESETS = [
    { id: 'olive', name: 'زيتوني', hint: 'للكافيهات', primary: '#5B6B4C' },
    { id: 'coffee', name: 'بنّي قهوة', hint: 'للمحامص', primary: '#6F4E37' },
    { id: 'burgundy', name: 'عنابي', hint: 'للمطاعم', primary: '#7B2D3A' },
    { id: 'orange', name: 'برتقالي', hint: 'للبوفيات والبرجر', primary: '#C2410C' },
    { id: 'green', name: 'أخضر', hint: 'للبقالات', primary: '#2E7D32' },
    { id: 'pink', name: 'وردي', hint: 'للحلويات', primary: '#BE185D' },
    { id: 'navy', name: 'كحلي', hint: 'عام وأنيق', primary: '#1E3A5F' },
    { id: 'blackgold', name: 'أسود ذهبي', hint: 'للفاخر', primary: '#1A1A1A', accent: '#B8901F' }
  ];
  ZQ.THEMES = [
    { id: 'cafe', name: 'كافيه', desc: 'هادئ واسع بصور كبيرة', icon: '☕' },
    { id: 'restaurant', name: 'مطعم', desc: 'بطاقات أفقية مرتبة', icon: '🍽️' },
    { id: 'buffet', name: 'بوفيه', desc: 'قائمة سريعة وزر إضافة', icon: '🥪' },
    { id: 'grocery', name: 'بقالة', desc: 'شبكة عمودين وإضافة سريعة', icon: '🛒' },
    { id: 'sweets', name: 'حلويات', desc: 'ناعم بزوايا دائرية', icon: '🧁' },
    { id: 'chicken', name: 'دجاج', desc: 'جريء بخطوط قوية', icon: '🍗' }
  ];
  ZQ.FONTS = { tajawal: "'Tajawal'", cairo: "'Cairo'" };

  const hexToRgb = (h) => { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return isNaN(n) ? [91, 107, 76] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const lum = (hex) => { const c = hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  ZQ.contrast = (a, b) => { const x = lum(a), y = lum(b || '#ffffff'); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  ZQ.mix = (a, b, t) => { const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
  /* يضمن تباينًا 4.5:1 على الأقل مع الأبيض بتغميق اللون تدريجيًا */
  ZQ.ensureContrast = (hex) => { let c = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#5B6B4C'; let i = 0; while (ZQ.contrast(c) < 4.5 && i++ < 30) c = ZQ.mix(c, '#000000', 0.06); return c; };

  ZQ.applyStore = function (store, el) {
    el = el || document.documentElement;
    const preset = ZQ.PRESETS.find((p) => p.id === store.colorPreset);
    const p = ZQ.ensureContrast(store.primaryColor || (preset && preset.primary));
    const acc = preset && preset.accent && preset.primary.toLowerCase() === String(store.primaryColor || '').toLowerCase() ? preset.accent : p;
    el.style.setProperty('--p', p);
    el.style.setProperty('--p-ink', ZQ.mix(p, '#000000', 0.25));
    el.style.setProperty('--p-soft', ZQ.mix(p, '#ffffff', 0.9));
    el.style.setProperty('--p-soft2', ZQ.mix(p, '#ffffff', 0.8));
    el.style.setProperty('--p-glow', ZQ.mix(p, '#ffffff', 0.55));
    el.style.setProperty('--acc', acc);
    el.style.setProperty('--font', (ZQ.FONTS[store.font] || ZQ.FONTS.tajawal) + ', "Noto Nastaliq Urdu", Tahoma, system-ui, sans-serif');
    el.setAttribute('data-theme', ZQ.THEMES.some((t) => t.id === store.theme) ? store.theme : 'cafe');
    if (el === document.documentElement) {
      let meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', p);
    }
    return p;
  };

  /* ───────── واجهة: رسائل وتأكيد ولوحات منزلقة ───────── */
  ZQ.toast = function (msg, type) {
    let host = $('#zq-toasts');
    if (!host) { host = document.createElement('div'); host.id = 'zq-toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.innerHTML = '<span class="ti">' + (type === 'err' ? '⚠️' : type === 'ok' ? '✓' : 'ℹ︎') + '</span><span>' + esc(msg) + '</span>';
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, type === 'err' ? 4200 : 2600);
  };

  const sheets = [];
  ZQ.openSheet = function (html, opts) {
    opts = opts || {};
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap' + (opts.cls ? ' ' + opts.cls : '');
    wrap.innerHTML = '<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true"' + (opts.label ? ' aria-label="' + esc(opts.label) + '"' : '') + '>' +
      '<div class="sheet-grip" aria-hidden="true"></div><button class="sheet-x" type="button" aria-label="' + esc(ZQ.t('close')) + '">✕</button><div class="sheet-body">' + html + '</div></div>';
    document.body.appendChild(wrap);
    document.body.classList.add('noscroll');
    const close = () => {
      if (wrap._closed) return; wrap._closed = true;
      wrap.classList.remove('in');
      const i = sheets.indexOf(wrap); if (i > -1) sheets.splice(i, 1);
      if (!sheets.length) document.body.classList.remove('noscroll');
      setTimeout(() => wrap.remove(), 280);
      opts.onClose && opts.onClose();
    };
    wrap._close = close;
    $('.sheet-bg', wrap).onclick = close;
    $('.sheet-x', wrap).onclick = close;
    sheets.push(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
    setTimeout(() => { const f = $('[autofocus]', wrap); if (f) f.focus(); else $('.sheet', wrap).focus && $('.sheet', wrap).setAttribute('tabindex', '-1'); }, 60);
    return { el: wrap, body: $('.sheet-body', wrap), close };
  };
  ZQ.closeTopSheet = () => { const s = sheets[sheets.length - 1]; if (s) { s._close(); return true; } return false; };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ZQ.closeTopSheet(); });

  ZQ.ask = function (msg, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let done = false;
      const s = ZQ.openSheet('<div class="ask"><div class="ask-ic">' + (opts.icon || '❔') + '</div><p class="ask-msg">' + esc(msg) + '</p>' +
        '<div class="row2"><button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-y>' + esc(opts.yes || ZQ.t('confirm')) + '</button>' +
        '<button class="btn ghost" data-n>' + esc(opts.no || ZQ.t('cancel')) + '</button></div></div>', { cls: 'small', onClose: () => { if (!done) resolve(false); } });
      $('[data-y]', s.body).onclick = () => { done = true; resolve(true); s.close(); };
      $('[data-n]', s.body).onclick = () => { done = true; resolve(false); s.close(); };
    });
  };

  /* ───────── QR محلي (qrcode-generator) ───────── */
  ZQ.qrSVG = function (text, opts) {
    opts = opts || {};
    const q = W.qrcode(0, opts.ecc || 'H');
    q.addData(text, 'Byte'); q.make();
    const n = q.getModuleCount(), m = opts.margin == null ? 4 : opts.margin, size = n + m * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="رمز QR">' +
      '<rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="' + (opts.color || '#000') + '"/></svg>';
  };
  ZQ.siteUrl = (store) => {
    const s = (store && store.siteUrl || '').trim();
    if (/^https:\/\//.test(s)) return s.replace(/\/+$/, '') + '/';
    if (location.protocol === 'file:') return 'https://your-menu.netlify.app/';
    /* مجلد المنيو نفسه لا جذر النطاق: معاينة GitHub Pages تحت /menus/<slug>/ */
    return location.origin + SCOPE;
  };

  /* إعدادات الهوية والطباعة وQR — تُحفظ في store وتصل الخادم/Blobs مع بقية الإعدادات */
  ZQ.printSettings = (store) => Object.assign(
    { format: 'a4', columns: 0, showImages: false, showCalories: true, showPrices: true },
    (store && store.print) || {});
  ZQ.qrSettings = (store) => Object.assign(
    { kind: 'cashier', invite: '', colorMode: 'brand' },
    (store && store.qr) || {});
  /* لون QR من هوية المحل مع ضمان قابلية المسح: تباين 7:1 على الأقل وإلا الأسود */
  ZQ.qrInk = (store) => {
    if (ZQ.qrSettings(store).colorMode === 'black') return '#000000';
    const ink = ZQ.mix(ZQ.ensureContrast(store && store.primaryColor), '#000000', 0.35);
    return ZQ.contrast(ink) >= 7 ? ink : '#000000';
  };

  /* وضع المعاينة مسموح فقط: file: أو stoooof1.github.io أو ?preview=1 (انظر pricing.previewAllowed) */
  ZQ.previewAllowed = () => P.previewAllowed(location);

  /* بذرة المعاينة عند فتح الملف مباشرة (file://) حيث لا يعمل fetch. لا تُحمَّل أبدًا على نطاق حي. */
  ZQ.loadSeed = function () {
    if (!ZQ.previewAllowed()) return Promise.resolve();
    if (W.ZQ_SEED || ZQ._seedP) return ZQ._seedP || Promise.resolve();
    ZQ._seedP = new Promise((res) => { const s = document.createElement('script'); s.src = 'js/preview-seed.js'; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
    return ZQ._seedP;
  };

  /* ───────── تصغير الصور في المتصفح ───────── */
  ZQ.resizeImage = function (file, maxW) {
    maxW = maxW || 800;
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => {
          if (b && b.type === 'image/webp') return resolve(b);
          c.toBlob((j) => (j ? resolve(j) : reject(new Error('تعذّر تحويل الصورة'))), 'image/jpeg', 0.82);
        }, 'image/webp', 0.8);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('الملف ليس صورة صالحة')); };
      img.src = url;
    });
  };
  const blobToDataURL = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

  /* ───────── مكتبة الصور الجاهزة ───────── */
  ZQ.library = {
    items: null,
    async load() {
      if (this.items) return this.items;
      try { const r = await fetch('images/library/catalog.json'); this.items = (await r.json()).items; }
      catch (e) { if (ZQ.previewAllowed()) await ZQ.loadSeed(); this.items = (W.ZQ_LIBRARY && W.ZQ_LIBRARY.items) || []; }
      return this.items;
    },
    match(name) {
      const n = String(name || '').toLowerCase();
      return (this.items || []).map((it) => ({ it, score: it.match.reduce((a, w) => a + (n.includes(String(w).toLowerCase()) ? w.length : 0), 0) }))
        .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.it);
    }
  };

  /* ───────── الاتصال بالخادم، أو وضع المعاينة المحلي ───────── */
  const TOKEN_KEY = 'zq_token';
  function weakPin(s) {
    s = String(s || '');
    if (!/^\d{4,8}$/.test(s)) return 'الرقم السري من 4 إلى 8 أرقام فقط';
    if (/^(\d)\1+$/.test(s)) return 'لا تستعمل رقمًا مكررًا مثل 1111';
    if ('01234567890123456789'.includes(s) || '98765432109876543210'.includes(s)) return 'لا تستعمل أرقامًا متتالية مثل 1234';
    if (/^(\d\d)\1+$/.test(s)) return 'لا تستعمل نمطًا مكررًا مثل 1212';
    return '';
  }
  ZQ.weakPin = weakPin;

  class HttpError extends Error { constructor(msg, status, data) { super(msg); this.status = status; this.data = data; } }
  ZQ.HttpError = HttpError;

  async function http(method, path, body, raw) {
    const h = {};
    const t = sessionStorage.getItem(skey(TOKEN_KEY)) || LS.get(TOKEN_KEY, '');
    if (t) h.authorization = 'Bearer ' + t;
    let b = body;
    if (body !== undefined && !raw) { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
    if (raw) h['content-type'] = body.type;
    const res = await fetch('/api' + path, { method, headers: h, body: b, cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json().catch(() => ({})) : null;
    if (!res.ok) throw new HttpError((data && data.error) || 'تعذّر الاتصال (' + res.status + ')', res.status, data);
    return data;
  }

  const server = {
    getMenu: () => http('GET', '/menu'),
    saveMenu: (m) => http('PUT', '/menu', m),
    coupon: (code) => http('GET', '/coupon?code=' + encodeURIComponent(code)),
    createOrder: (o) => http('POST', '/orders', o),
    serviceRequest: (o) => http('POST', '/service', o),
    setServiceStatus: (key, status) => http('PATCH', '/service/' + key, { status }),
    arrived: (key, secret) => http('POST', '/orders/' + key + '/arrived', { secret }),
    login: (pin) => http('POST', '/login', { pin }),
    changePin: (current, next) => http('POST', '/pin', { current, next }),
    me: () => http('GET', '/me'),
    listOrders: (q) => http('GET', '/orders?days=' + (q.days || 2) + (q.rev ? '&rev=' + encodeURIComponent(q.rev) : '')),
    setStatus: (key, status) => http('PATCH', '/orders/' + key, { status }),
    uploadImage: async (blob) => (await http('POST', '/images', blob, true)).url,
    backup: async () => {
      const t = sessionStorage.getItem(skey(TOKEN_KEY)) || LS.get(TOKEN_KEY, '');
      const res = await fetch('/api/backup', { headers: { authorization: 'Bearer ' + t } });
      if (!res.ok) throw new HttpError('تعذّر تنزيل النسخة', res.status);
      return res.blob();
    },
    archive: () => http('POST', '/archive')
  };

  /* المعاينة: نفس واجهة الخادم لكن في localStorage، لتجربة القالب بلا خادم */
  const PV = { menu: 'zq_pv_menu', orders: 'zq_pv_orders', pin: 'zq_pv_pin', seq: 'zq_pv_seq', service: 'zq_pv_service' };
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const validMenu = (m) => m && typeof m === 'object' && m.store && typeof m.store === 'object' && Array.isArray(m.categories) && Array.isArray(m.products);
  async function pvMenu() {
    let m = LS.get(PV.menu, null);
    if (!validMenu(m)) m = null; /* نسخة معاينة قديمة فاسدة لا توقف المنيو */
    try {
      const r = await fetch('menu.json', { cache: 'no-store' }); if (!r.ok) throw 0;
      const fresh = await r.json();
      /* تصحيح بيانات المحل المنشورة يصل لزائر سابق: إصدار بيانات أعلى يستبدل نسخة المعاينة القديمة */
      if (!validMenu(fresh)) throw 0;
      if (!m || Number(fresh.store && fresh.store.dataVersion || 0) > Number(m.store && m.store.dataVersion || 0)) { m = fresh; LS.set(PV.menu, m); }
      return m;
    } catch (e) {
      if (m) return m;
      await ZQ.loadSeed(); m = JSON.parse(JSON.stringify(W.ZQ_SEED || { store: { name: 'متجر' }, categories: [], products: [] }));
      LS.set(PV.menu, m);
      return m;
    }
  }
  const pvAdmin = () => sessionStorage.getItem(skey(TOKEN_KEY)) === 'preview';
  const preview = {
    async getMenu() {
      await delay(250);
      const m = JSON.parse(JSON.stringify(await pvMenu()));
      if (!pvAdmin()) { m.store.hasCoupons = (m.store.coupons || []).some((c) => c.active !== false); delete m.store.coupons; }
      return m;
    },
    async saveMenu(m) { if (!pvAdmin()) throw new HttpError('غير مصرح', 401); if (!LS.set(PV.menu, m)) throw new HttpError('مساحة المتصفح ممتلئة، صغّر الصور', 413); return { ok: true }; },
    async coupon(code) {
      await delay(200);
      const m = await pvMenu();
      const c = (m.store.coupons || []).find((x) => x.code === String(code).toUpperCase() && x.active !== false);
      if (!c) throw new HttpError('الكود غير صحيح أو منتهي', 404);
      return c;
    },
    async createOrder(o) {
      await delay(450);
      const m = await pvMenu();
      const v = P.validateOrder(m, o);
      if (!v.ok) throw new HttpError(v.errors[0], 422, { errors: v.errors });
      const no = LS.get(PV.seq, 1000) + 1; LS.set(PV.seq, no);
      const key = 'o-' + Date.now() + '-' + uid(), secret = uid() + uid();
      const order = Object.assign({ key, no, createdAt: Date.now(), status: 'new', arrived: false, secret }, v.clean,
        { lines: v.priced.lines, subtotal: v.priced.subtotal, discount: v.priced.discount, coupon: v.priced.coupon, deliveryFee: v.priced.deliveryFee, vat: v.priced.vat, vatAmount: v.priced.vatAmount, vatRate: v.priced.vatRate, beforeVat: v.priced.beforeVat, total: v.priced.total });
      const all = LS.get(PV.orders, []); all.push(order); LS.set(PV.orders, all.slice(-300));
      return { ok: true, key, no, secret, total: v.priced.total, priced: v.priced, whatsappText: P.whatsappText(m.store, v.clean, v.priced, { no }) };
    },
    async serviceRequest(o) {
      await delay(300);
      const m = await pvMenu();
      const v = P.validateService(m.store, o);
      if (!v.ok) throw new HttpError(v.errors[0], 422, { errors: v.errors });
      const all = LS.get(PV.service, []);
      if (all.some((o) => o.kind === v.clean.kind && o.table === v.clean.table && o.status === 'new' && Date.now() - o.createdAt < 60000)) {
        throw new HttpError('وصلنا طلبك قبل قليل، انتظر لحظات', 429);
      }
      const key = 's-' + Date.now() + '-' + uid();
      const rec = Object.assign({ key, createdAt: Date.now(), status: 'new' }, v.clean);
      all.push(rec); LS.set(PV.service, all.slice(-200));
      return { ok: true, key, whatsappText: P.serviceWhatsappText(m.store, v.clean) };
    },
    async setServiceStatus(key, status) { const all = LS.get(PV.service, []); const r = all.find((x) => x.key === key); if (r) { r.status = status; LS.set(PV.service, all); } return { ok: true }; },
    async arrived(key, secret) {
      const all = LS.get(PV.orders, []); const o = all.find((x) => x.key === key);
      if (!o || o.secret !== secret) throw new HttpError('الطلب غير موجود', 404);
      o.arrived = true; o.arrivedAt = Date.now(); LS.set(PV.orders, all); return { ok: true };
    },
    async login(pin) {
      await delay(400);
      if (String(pin) !== String(LS.get(PV.pin, '1234'))) throw new HttpError('الرقم السري غير صحيح (المعاينة: 1234)', 401);
      return { token: 'preview', mustChangePin: false };
    },
    async changePin(current, next) {
      if (String(current) !== String(LS.get(PV.pin, '1234'))) throw new HttpError('الرقم السري الحالي غير صحيح', 401);
      const w = weakPin(next); if (w) throw new HttpError(w, 422);
      LS.set(PV.pin, String(next)); return { ok: true, token: 'preview' };
    },
    async me() { if (!pvAdmin()) throw new HttpError('غير مصرح', 401); return { ok: true }; },
    async listOrders(q) {
      if (!pvAdmin()) throw new HttpError('غير مصرح', 401);
      const since = Date.now() - (q.days || 2) * 86400000;
      return { orders: LS.get(PV.orders, []).filter((o) => o.createdAt >= since).map((o) => { const c = Object.assign({}, o); delete c.secret; return c; }).sort((a, b) => b.createdAt - a.createdAt),
        service: LS.get(PV.service, []).filter((o) => o.createdAt >= since).sort((a, b) => b.createdAt - a.createdAt), rev: String(Date.now()) };
    },
    async setStatus(key, status) { const all = LS.get(PV.orders, []); const o = all.find((x) => x.key === key); if (o) { o.status = status; LS.set(PV.orders, all); } return { ok: true }; },
    async uploadImage(blob) { return blobToDataURL(blob); },
    async backup() { return new Blob([JSON.stringify({ app: 'zarraqai-menu', preview: true, exportedAt: new Date().toISOString(), menu: await pvMenu(), orders: LS.get(PV.orders, []) }, null, 1)], { type: 'application/json' }); },
    async archive() { const cut = Date.now() - 30 * 86400000; const all = LS.get(PV.orders, []); const keep = all.filter((o) => o.createdAt >= cut); LS.set(PV.orders, keep); return { ok: true, moved: all.length - keep.length }; },
    reset() { Object.values(PV).forEach(LS.del); }
  };

  ZQ.api = {
    mode: null,
    async init() {
      if (this.mode) return this.mode;
      const pv = ZQ.previewAllowed();
      if (location.protocol === 'file:') return this._use('preview');
      /* على نطاق حي (Netlify ودومين المحل) فشل /api خطأ عربي ظاهر مع إعادة محاولة في الواجهة:
         لا محاكاة متصفح، لا حفظ/طلبات localStorage، ولا رقم تجريبي. المعاينة فقط حيث سُمح بها. */
      const down = (status) => new HttpError('تعذّر الاتصال بخادم المحل' + (status ? ' (' + status + ')' : '') + '. لم يُرسل أي طلب ولم يُحفظ شيء؛ تحقق من الاتصال واضغط إعادة المحاولة.', status || 0);
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
        const res = await fetch('/api/menu', { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('json')) { this._first = await res.json(); return this._use('server'); }
        if (pv) return this._use('preview');
        throw down(res.status);
      } catch (e) {
        if (e instanceof HttpError) throw e;
        if (pv) return this._use('preview');
        throw down(0);
      }
    },
    _use(mode) {
      if (mode === 'preview' && !ZQ.previewAllowed()) throw new HttpError('تعذّر الاتصال بخادم المحل. لم يُرسل أي طلب؛ تحقق من الاتصال واضغط إعادة المحاولة.', 0);
      this.mode = mode;
      Object.assign(this, mode === 'server' ? server : preview);
      if (mode === 'preview') ZQ.previewBar();
      return mode;
    },
    async menu() { if (this._first) { const m = this._first; this._first = null; return m; } return this.getMenu(); },
    setToken(t, remember) { sessionStorage.setItem(skey(TOKEN_KEY), t); if (remember) LS.set(TOKEN_KEY, t); },
    clearToken() { sessionStorage.removeItem(skey(TOKEN_KEY)); LS.del(TOKEN_KEY); },
    hasToken() { return !!(sessionStorage.getItem(skey(TOKEN_KEY)) || LS.get(TOKEN_KEY, '')); },
    resetPreview() { preview.reset(); }
  };
  // نقل التوكن المحفوظ إلى الجلسة
  try { const t = LS.get(TOKEN_KEY, ''); if (t && !sessionStorage.getItem(skey(TOKEN_KEY))) sessionStorage.setItem(skey(TOKEN_KEY), t); } catch (e) { /* */ }

  ZQ.previewBar = function () {
    if ($('#pv-bar') || document.body.dataset.print) return;
    const b = document.createElement('div');
    b.id = 'pv-bar';
    const isAdmin = document.body.dataset.page === 'admin';
    const barText = () => '<span>' + esc(isAdmin ? '👁️ معاينة تجريبية: جرّب كل شيء، والحفظ والطلبات في متصفحك فقط • الرقم التجريبي 1234' : '⚠️ صنفان بسعرهما من قائمة المحل في خرائط جوجل، وبقية الأصناف تجريبية بأسعار تقريبية بانتظار تأكيد المحل — لا تُطلب بسعر غير مؤكد') + '</span>' +
      '<button type="button">' + esc(isAdmin ? 'إعادة الضبط' : ZQ.t('reset')) + '</button>';
    b.innerHTML = barText();
    b._refresh = () => { b.innerHTML = barText(); bindReset(); };
    document.body.prepend(b);
    const bindReset = () => { $('button', b).onclick = async () => { if (await ZQ.ask(isAdmin ? 'مسح بيانات المعاينة والعودة للمنيو الأصلية؟' : ZQ.t('resetAsk'), { yes: isAdmin ? 'امسح' : ZQ.t('wipe'), danger: true })) { preview.reset(); ZQ.api.clearToken(); location.reload(); } }; };
    bindReset();
  };

  /* ───────── التذييل الثابت ───────── */
  ZQ.WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 1 1 7.99 4.42zm8.02-17.45A11.27 11.27 0 0 0 12.04.75C5.8.75.72 5.83.72 12.07c0 2 .52 3.94 1.51 5.66L.62 23.25l5.65-1.48a11.3 11.3 0 0 0 5.77 1.47h.01c6.24 0 11.32-5.08 11.32-11.32 0-3.02-1.18-5.87-3.31-8z"/></svg>';
  ZQ.adminFootLink = function () {
    return '<a class="foot-admin" href="admin.html">' + esc(ZQ.t('adminPanel')) + '</a>';
  };
  ZQ.footerHTML = function () {
    const link = 'https://wa.me/966552721966?text=' + encodeURIComponent('السلام عليكم، شفت منيو إلكترونية من تصميمكم وأبغى أستفسر عنها');
    return '<a class="zq-credit" href="' + link + '" target="_blank" rel="noopener">' + esc(ZQ.t('designCredit')) + ' <b>zarraqai</b> ' + ZQ.WA_ICON + '</a>';
  };
})(window);
