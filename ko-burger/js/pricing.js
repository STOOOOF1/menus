/* ZARRAQAI — منطق التسعير والتحقق المشترك بين المتصفح والخادم.
   ملف عادي (ليس module) يعرّف globalThis.ZQPricing حتى يعمل بفتح الملف مباشرة وفي الدالة. */
(function (G) {
  'use strict';
  const VAT_RATE = 0.15;
  /* إعدادات الضريبة والفاتورة: store.vatRate نسبة مئوية (افتراضي 15)،
     store.pricesIncludeVat (والقديم vatIncluded للتوافق)، store.vatNumber اختياري */
  function vatRate(store) {
    const v = num(store && store.vatRate);
    return v === null ? 15 : Math.min(100, Math.max(0, v));
  }
  function pricesIncludeVat(store) {
    if (store && store.pricesIncludeVat !== undefined) return store.pricesIncludeVat !== false;
    return !store || store.vatIncluded !== false;
  }
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
  const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));

  const ORDER_TYPES = {
    delivery: { label: 'توصيل', icon: '🛵', cta: 'أرسل طلب التوصيل' },
    pickup:   { label: 'استلام من المحل', icon: '🛍️', cta: 'أرسل طلب الاستلام' },
    dinein:   { label: 'محلي', icon: '🪑', cta: 'أرسل الطلب' },
    tables:   { label: 'طاولة', icon: '🍽️', cta: 'أرسل طلب الطاولة' },
    curbside: { label: 'في السيارة', icon: '🚗', cta: 'أرسل طلب السيارة' }
  };
  const TYPE_ORDER = ['pickup', 'curbside', 'dinein', 'tables', 'delivery'];
  const PAYMENT = { cash: 'كاش 💵', card: 'شبكة 💳' };

  function enabledTypes(store) {
    const t = (store && store.orderTypes) || {};
    return TYPE_ORDER.filter((k) => t[k]);
  }
  function enabledPayments(store) {
    const p = (store && store.paymentMethods) || {};
    return ['cash', 'card'].filter((k) => p[k]);
  }
  // أنواع الطلب التي يُسأل فيها الزبون عن طريقة الدفع
  const ASK_PAYMENT = { delivery: true, pickup: true, curbside: true };

  function fmt(n) {
    const v = r2(n);
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  }

  function minPrice(p) {
    if (Array.isArray(p.sizes) && p.sizes.length) {
      const prices = p.sizes.map((s) => num(s.price)).filter((x) => x !== null);
      return prices.length ? Math.min.apply(null, prices) : null;
    }
    return num(p.price);
  }
  function isOrderable(p) {
    return !!p && p.available !== false && !p.needsReview && minPrice(p) !== null;
  }

  /* عقد البيانات الموحد: addonGroups بخيارات مسعّرة وإلزامية، وoptions القديمة للتوافق.
     عند وجود الاسم نفسه في الاثنين يغلب addonGroups حتى لا يُحسب الخيار مرتين. */
  function choiceGroups(p) {
    const out = [], seen = {};
    for (const g of (p && p.addonGroups) || []) {
      if (!g || !g.name || seen[g.name]) continue; seen[g.name] = 1;
      out.push({ name: g.name, required: !!g.required,
        choices: (g.choices || []).map((c) => typeof c === 'string' ? { name: c, price: 0 } : { name: c.name, price: num(c.price) || 0 }).filter((c) => c.name) });
    }
    for (const g of (p && p.options) || []) {
      if (!g || !g.name || seen[g.name]) continue; seen[g.name] = 1;
      out.push({ name: g.name, required: false,
        choices: (g.choices || []).map((c) => typeof c === 'string' ? { name: c, price: 0 } : { name: c.name, price: num(c.price) || 0 }).filter((c) => c.name) });
    }
    return out.filter((g) => g.choices.length);
  }
  /* badge مفردة في العقد، وbadges مصفوفة للتوافق */
  function badgesOf(p) {
    const out = [];
    if (p && p.badge) out.push(p.badge);
    for (const b of (p && p.badges) || []) if (out.indexOf(b) === -1) out.push(b);
    return out;
  }

  /* سعر وحدة واحدة من صنف بحسب اختيارات الزبون. يعيد {ok, err, unit, size, addons, options} */
  function unitPrice(p, item) {
    if (!p) return { ok: false, err: 'صنف غير موجود' };
    if (p.available === false) return { ok: false, err: '«' + p.name + '» غير متوفر حاليًا' };
    if (p.needsReview || minPrice(p) === null) return { ok: false, err: 'سعر «' + p.name + '» غير محدد' };
    let unit, size = '';
    if (Array.isArray(p.sizes) && p.sizes.length) {
      const s = item.size ? p.sizes.find((x) => x.name === item.size) : p.sizes[0];
      if (!s || num(s.price) === null) return { ok: false, err: 'حجم غير صالح في «' + p.name + '»' };
      unit = num(s.price); size = s.name;
    } else {
      unit = num(p.price);
    }
    const addons = [];
    const wanted = Array.isArray(item.addons) ? item.addons : [];
    const seen = {};
    for (const name of wanted) {
      if (seen[name]) continue; seen[name] = 1;
      const a = (p.addons || []).find((x) => x.name === name);
      if (!a) return { ok: false, err: 'إضافة غير صالحة في «' + p.name + '»' };
      const ap = num(a.price) || 0;
      addons.push({ name: a.name, price: ap });
      unit += ap;
    }
    const options = {};
    for (const g of choiceGroups(p)) {
      const chosen = item.options && item.options[g.name];
      const names = g.choices.map((c) => c.name);
      if (chosen && names.indexOf(chosen) === -1) return { ok: false, err: 'خيار غير صالح في «' + p.name + '»' };
      if (g.required && !chosen) return { ok: false, err: 'اختر «' + g.name + '» في «' + p.name + '»' };
      const pick = g.choices.find((c) => c.name === (chosen || names[0]));
      if (pick) { options[g.name] = pick.name; unit += num(pick.price) || 0; }
    }
    return { ok: true, unit: r2(unit), size, addons, options };
  }

  function checkCoupon(coupons, code, subtotal) {
    code = clip(code, 30).toUpperCase();
    if (!code) return { ok: false, err: '' };
    const c = (coupons || []).find((x) => String(x.code || '').toUpperCase() === code);
    if (!c || c.active === false) return { ok: false, err: 'الكود غير صحيح أو منتهي' };
    if (num(c.minOrder) && subtotal < num(c.minOrder)) return { ok: false, err: 'الكود يتطلب طلبًا بقيمة ' + fmt(c.minOrder) + ' على الأقل' };
    let d = c.type === 'fixed' ? num(c.value) || 0 : r2(subtotal * (num(c.value) || 0) / 100);
    if (num(c.maxDiscount) && d > num(c.maxDiscount)) d = num(c.maxDiscount);
    d = Math.min(r2(d), subtotal);
    return { ok: true, discount: d, coupon: { code: String(c.code).toUpperCase(), type: c.type, value: num(c.value) } };
  }

  /* يحسب الطلب كاملًا من المنيو. couponInfo اختياري (للمتصفح الذي لا يملك قائمة الأكواد). */
  function priceOrder(menu, order, couponInfo) {
    const store = menu.store || {};
    const errors = [];
    const lines = [];
    let subtotal = 0;
    const items = Array.isArray(order.items) ? order.items.slice(0, 60) : [];
    for (const it of items) {
      const p = (menu.products || []).find((x) => x.id === it.productId);
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 99)) { errors.push('كمية غير صالحة'); continue; }
      const u = unitPrice(p, it);
      if (!u.ok) { errors.push(u.err); continue; }
      const total = r2(u.unit * qty);
      subtotal = r2(subtotal + total);
      lines.push({ productId: p.id, name: p.name, emoji: p.emoji || '', size: u.size, addons: u.addons, options: u.options,
        qty, unit: u.unit, total, note: clip(it.note, 120) });
    }
    let discount = 0, coupon = null, couponError = '';
    if (order.coupon) {
      let c;
      if (couponInfo) c = checkCoupon([Object.assign({ active: true }, couponInfo)], order.coupon, subtotal);
      else c = checkCoupon(store.coupons, order.coupon, subtotal);
      if (c.ok) { discount = c.discount; coupon = c.coupon; } else couponError = c.err;
    }
    const deliveryFee = order.type === 'delivery' ? r2(num(store.deliveryFee) || 0) : 0;
    const base = r2(subtotal - discount + deliveryFee);
    const rate = vatRate(store) / 100;
    const incl = pricesIncludeVat(store);
    const vat = incl ? 0 : r2(base * rate);
    const total = r2(base + vat);
    const vatInside = incl ? r2(base - base / (1 + rate)) : 0;
    const vatAmount = incl ? vatInside : vat;
    return { ok: errors.length === 0, errors, lines, subtotal, discount, coupon, couponError, deliveryFee, vat, vatInside,
      vatAmount, vatRate: vatRate(store), pricesIncludeVat: incl, beforeVat: r2(total - vatAmount), total,
      count: lines.reduce((a, l) => a + l.qty, 0) };
  }

  function normPhone(s) {
    let d = String(s || '').replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^\d+]/g, '');
    return d.slice(0, 16);
  }

  /* تحقق كامل من الطلب: البيانات المطلوبة لكل نوع + إعادة الحساب. يعيد {ok, errors, clean, priced} */
  function validateOrder(menu, raw, opts) {
    opts = opts || {};
    const store = menu.store || {};
    const errors = [];
    const o = raw || {};
    if (store.isOpen === false) errors.push('المتجر مغلق الآن، لا يستقبل طلبات');
    const types = enabledTypes(store);
    const type = String(o.type || '');
    if (types.indexOf(type) === -1) errors.push('اختر نوع الطلب');
    const c = o.customer || {};
    const clean = {
      type,
      customer: { name: clip(c.name, 40), phone: normPhone(c.phone), address: clip(c.address, 200) },
      table: null, car: null, payment: null,
      note: clip(o.note, 200),
      coupon: clip(o.coupon, 30).toUpperCase(),
      items: Array.isArray(o.items) ? o.items.slice(0, 60).map((it) => ({
        productId: clip(it.productId, 40), size: clip(it.size, 40),
        addons: Array.isArray(it.addons) ? it.addons.slice(0, 20).map((a) => clip(a, 60)) : [],
        options: it.options && typeof it.options === 'object' ? Object.keys(it.options).slice(0, 10).reduce((m, k) => { m[clip(k, 40)] = clip(it.options[k], 40); return m; }, {}) : {},
        qty: Math.floor(Number(it.qty)) || 0, note: clip(it.note, 120)
      })) : []
    };
    if (!clean.items.length) errors.push('السلة فارغة');
    const needName = type !== 'tables';
    const needPhone = type === 'delivery' || type === 'pickup' || type === 'curbside';
    if (needName && clean.customer.name.length < 2) errors.push('اكتب الاسم');
    if (needPhone && clean.customer.phone.replace(/\D/g, '').length < 9) errors.push('اكتب رقم جوال صحيح');
    if (type === 'delivery' && clean.customer.address.length < 5) errors.push('اكتب عنوان التوصيل');
    if (type === 'tables') {
      const t = Math.floor(Number(o.table));
      const max = Math.floor(Number(store.tables && store.tables.count)) || 999;
      if (!(t >= 1 && t <= max)) errors.push('رقم الطاولة غير صحيح'); else clean.table = t;
    }
    if (type === 'curbside') {
      const car = o.car || {};
      clean.car = { brand: clip(car.brand, 30), color: clip(car.color, 30), plate: clip(car.plate, 12) };
      if (!clean.car.brand) errors.push('اختر شركة السيارة');
      if (!clean.car.color) errors.push('اختر لون السيارة');
    }
    if (ASK_PAYMENT[type]) {
      const pays = enabledPayments(store);
      if (pays.length) {
        if (pays.indexOf(o.payment) === -1) errors.push('اختر طريقة الدفع'); else clean.payment = o.payment;
      }
    }
    const priced = priceOrder(menu, clean, opts.couponInfo);
    priced.errors.forEach((e) => errors.push(e));
    if (clean.coupon && priced.couponError) errors.push(priced.couponError);
    if (type === 'delivery' && num(store.minOrder) && priced.subtotal < num(store.minOrder)) {
      errors.push('الحد الأدنى لطلب التوصيل ' + fmt(store.minOrder) + ' ' + (store.currency || 'ر.س'));
    }
    return { ok: errors.length === 0, errors: Array.from(new Set(errors)), clean, priced };
  }

  function whatsappText(store, order, priced, meta) {
    const cur = store.currency || 'ر.س';
    const T = ORDER_TYPES[order.type] || { label: order.type, icon: '' };
    const L = [];
    const bar = '━━━━━━━━━━━━';
    L.push('🧾 *طلب جديد' + (meta && meta.no ? ' #' + meta.no : '') + '*');
    L.push('🏪 ' + (store.name || ''));
    L.push(bar);
    L.push(T.icon + ' نوع الطلب: *' + T.label + '*');
    if (order.customer && order.customer.name) L.push('👤 الاسم: ' + order.customer.name);
    if (order.customer && order.customer.phone) L.push('📞 الجوال: ' + order.customer.phone);
    if (order.type === 'delivery') L.push('🏠 العنوان: ' + order.customer.address);
    if (order.type === 'tables') L.push('🍽️ رقم الطاولة: *' + order.table + '*');
    if (order.car) L.push('🚗 السيارة: *' + [order.car.brand, order.car.color, order.car.plate ? 'لوحة ' + order.car.plate : ''].filter(Boolean).join(' • ') + '*');
    if (order.payment) L.push('💳 الدفع: ' + (PAYMENT[order.payment] || order.payment));
    L.push(bar);
    for (const l of priced.lines) {
      L.push('▫️ ' + l.qty + '× *' + l.name + '*' + (l.size ? ' (' + l.size + ')' : '') + ' — ' + fmt(l.total) + ' ' + cur);
      const opts = Object.keys(l.options || {}).map((k) => l.options[k]);
      if (opts.length) L.push('     ' + opts.join('، '));
      if (l.addons.length) L.push('     ➕ ' + l.addons.map((a) => a.name).join('، '));
      if (l.note) L.push('     ✏️ ' + l.note);
    }
    L.push(bar);
    L.push('المجموع: ' + fmt(priced.subtotal) + ' ' + cur);
    if (priced.discount) L.push('الخصم' + (priced.coupon ? ' (' + priced.coupon.code + ')' : '') + ': −' + fmt(priced.discount) + ' ' + cur);
    if (priced.deliveryFee) L.push('التوصيل: ' + fmt(priced.deliveryFee) + ' ' + cur);
    const rate = priced.vatRate != null ? priced.vatRate : vatRate(store);
    const vatAmount = priced.vatAmount != null ? priced.vatAmount : (priced.vat || priced.vatInside || 0);
    L.push(bar);
    L.push('🧾 *' + (store.vatNumber ? 'فاتورة ضريبية مبسطة' : 'إيصال طلب') + (meta && meta.no ? ' #' + meta.no : '') + '*');
    if (store.vatNumber) L.push('الرقم الضريبي: ' + String(store.vatNumber).replace(/\D/g, ''));
    L.push('المجموع قبل الضريبة: ' + fmt(priced.beforeVat != null ? priced.beforeVat : r2(priced.total - vatAmount)) + ' ' + cur);
    L.push('ضريبة القيمة المضافة ' + rate + '%: ' + fmt(vatAmount) + ' ' + cur);
    L.push('💰 *الإجمالي شامل الضريبة: ' + fmt(priced.total) + ' ' + cur + '*');
    if (order.note) L.push('📝 ملاحظة: ' + order.note);
    return L.join('\n');
  }

  const api = { VAT_RATE, vatRate, pricesIncludeVat, ORDER_TYPES, TYPE_ORDER, PAYMENT, ASK_PAYMENT, r2, clip, num, fmt, minPrice, isOrderable,
    enabledTypes, enabledPayments, unitPrice, checkCoupon, priceOrder, validateOrder, whatsappText, normPhone , choiceGroups, badgesOf };
  G.ZQPricing = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
