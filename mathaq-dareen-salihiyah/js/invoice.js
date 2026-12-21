/* ZARRAQAI — فاتورة الطلب: توليد ملف HTML قابل للطباعة/الحفظ PDF من المتصفح،
   تحميل تلقائي بعد اعتماد الطلب، ومشاركة الملف عبر مشاركة النظام في الجوال.
   رابط wa.me لا يستطيع إرفاق ملف؛ المشاركة بالملف هي الطريق لإرساله واتساب. */
(function () {
  'use strict';
  const P = window.ZQPricing;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function settings(store) {
    store = store || {};
    return {
      enabled: store.invoiceEnabled !== false,
      autoDownload: store.invoiceAutoDownload !== false,
      vatNumber: String(store.vatNumber || '').replace(/\D/g, '').slice(0, 15),
      vatRate: P.vatRate(store),
      pricesIncludeVat: P.pricesIncludeVat(store),
      thermalWidth: Number(store.invoiceThermalWidth) === 58 ? 58 : 80
    };
  }

  function invoiceData(store, order, priced, meta) {
    const s = settings(store);
    const no = (meta && (meta.invoiceNo || meta.no)) || '';
    const ts = (meta && meta.ts) || Date.now();
    const d = new Date(ts);
    const vatAmount = priced.vatAmount != null ? priced.vatAmount : (priced.vat || priced.vatInside || 0);
    return {
      no, ts, date: d.toLocaleDateString('ar-SA-u-nu-latn'), time: d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
      taxInvoice: !!s.vatNumber, vatNumber: s.vatNumber, vatRate: s.vatRate, pricesIncludeVat: s.pricesIncludeVat,
      beforeVat: P.r2(priced.total - vatAmount), vatAmount: P.r2(vatAmount), total: priced.total
    };
  }

  const langOf = (order, meta) => P.langOf((meta && meta.lang) || (order && order.lang) || (window.ZQ && ZQ.lang) || 'ar');
  function qrPayload(store, inv, lang) {
    /* بيانات الفاتورة الأساسية نصيًا حتى يقرأها أي ماسح دون خادم */
    return [P.loc(store, 'name', lang), inv.vatNumber ? P.t(lang, 'qrVatNumber') + ': ' + inv.vatNumber : '', P.t(lang, 'qrInvoice') + ': ' + inv.no,
      inv.date + ' ' + inv.time, P.t(lang, 'qrBeforeVat') + ': ' + P.fmt(inv.beforeVat), P.t(lang, 'qrVat') + ' ' + inv.vatRate + '%: ' + P.fmt(inv.vatAmount),
      P.t(lang, 'qrTotal') + ': ' + P.fmt(inv.total) + ' ' + P.currencyOf(store, lang)].filter(Boolean).join('\n');
  }

  function html(store, order, priced, meta) {
    const lang = langOf(order, meta);
    const t = (k, v) => P.t(lang, k, v);
    const inv = invoiceData(store, order, priced, meta);
    const cur = P.currencyOf(store, lang);
    const T = P.ORDER_TYPES[order.type] || { label: order.type, icon: '' };
    const c = order.customer || {};
    const color = '#000'; const W = settings(store).thermalWidth; const fs = W === 58 ? 11 : 12.5;
    const logo = store.logoImage && /^(https?:|data:image\/)/.test(store.logoImage)
      ? '<img src="' + esc(store.logoImage) + '" alt="" style="width:44px;height:44px;object-fit:contain;border-radius:14px">'
      : '<div style="font-size:30px;line-height:1">' + esc(store.logo || '🍽️') + '</div>';
    let qr = '';
    try { if (window.ZQ && ZQ.qrSVG) qr = ZQ.qrSVG(qrPayload(store, inv, lang), { color: '#000000' }); } catch (e) { qr = ''; }
    const rows = priced.lines.map((l) => {
      const sep = lang === 'en' ? ', ' : '، ';
      const opts = (l.optionsList && l.optionsList.length)
        ? l.optionsList.map((o) => P.loc({ name: o.value, nameEn: o.valueEn, nameUr: o.valueUr }, 'name', lang)).join(sep)
        : Object.keys(l.options || {}).map((k) => l.options[k]).join(sep);
      const adds = (l.addons || []).map((a) => P.loc(a, 'name', lang) + (a.price ? ' (+' + P.fmt(a.price) + ')' : '')).join(sep);
      const sub = [P.loc(l, 'size', lang), opts, adds, l.note].filter(Boolean).join(' • ');
      return '<tr><td><b>' + esc(P.loc(l, 'name', lang)) + '</b>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</td>' +
        '<td class="n">' + l.qty + '</td><td class="n">' + P.fmt(l.unit) + '</td><td class="n"><b>' + P.fmt(l.total) + '</b></td></tr>';
    }).join('');
    const cust = [c.name ? esc(t('waName')) + ': ' + esc(c.name) : '', c.phone ? esc(t('waPhone')) + ': <span dir="ltr">' + esc(c.phone) + '</span>' : '',
      order.type === 'delivery' && c.address ? esc(t('waAddress')) + ': ' + esc(c.address) : '',
      order.type === 'tables' && order.table ? esc(t('table')) + ': ' + esc(order.table) + (order.tableLabel ? ' — ' + esc(order.tableLabel) : '') : '',
      order.car ? esc(t('waCar')) + ': ' + esc([order.car.brand, order.car.color, order.car.plate ? t('waPlate') + ' ' + order.car.plate : ''].filter(Boolean).join(' • ')) : '',
      order.payment ? esc(t('waPayment')) + ': ' + esc(P.PAYMENT[order.payment] ? t('pay_' + order.payment) : order.payment) : ''].filter(Boolean);
    return '<!doctype html><html lang="' + lang + '" dir="' + (lang === 'en' ? 'ltr' : 'rtl') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc(inv.taxInvoice ? t('taxInvoice') : t('orderReceipt')) + ' #' + esc(inv.no) + ' — ' + esc(P.loc(store, 'name', lang)) + '</title><style>' +
      '@page{size:' + W + 'mm auto;margin:0}body{font-family:Tajawal,"Noto Nastaliq Urdu",Tahoma,system-ui,sans-serif;background:#fff;color:#000;margin:0;padding:0;font-size:' + fs + 'px;line-height:1.45}' +
      '.inv{width:' + W + 'mm;max-width:100%;box-sizing:border-box;margin:auto;background:#fff;padding:3mm 2.5mm}' +
      '.hd{text-align:center;border-bottom:1.5px dashed #000;padding-bottom:8px}h1{margin:4px 0 2px;font-size:' + (W===58?16:19) + 'px}' +
      '.kind{display:inline-block;margin-top:8px;padding:4px 14px;border-radius:99px;background:' + color + ';color:#fff;font-weight:800;font-size:14px}' +
      '.meta{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;color:#000;font-size:' + fs + 'px;margin:8px 0}' +
      'table{width:100%;border-collapse:collapse;font-size:' + fs + 'px;table-layout:fixed}th{text-align:start;color:#000;font-size:' + (fs-1) + 'px;border-bottom:1.5px solid #000;padding:5px 2px}th:first-child{width:46%}' +
      'td{padding:6px 2px;border-bottom:1px dashed #999;vertical-align:top;word-break:break-word}.n{text-align:end;white-space:nowrap}.sub{color:#222;font-size:' + (fs-1) + 'px;margin-top:2px}' +
      '.sum{margin-top:8px;font-size:' + fs + 'px}.sum div{display:flex;justify-content:space-between;gap:8px;padding:3px 0}.sum .tot{font-size:' + (fs+4) + 'px;font-weight:800;color:#000;border-top:2px solid #000;margin-top:5px;padding-top:7px}' +
      '.qr{text-align:center;margin-top:10px}.qr svg{width:' + (W===58?30:38) + 'mm;height:' + (W===58?30:38) + 'mm}.qr p{color:#000;font-size:10px;margin:4px 0 0}' +
      '.ft{text-align:center;color:#000;font-size:10.5px;margin-top:10px;border-top:1px dashed #000;padding-top:7px}.ft a{color:#000;text-decoration:none}' +
      '@media print{html,body{width:' + W + 'mm}.inv{width:' + W + 'mm}}' +
      '</style></head><body><div class="inv"><div class="hd">' + logo + '<h1>' + esc(P.loc(store, 'name', lang)) + '</h1>' +
      (inv.vatNumber ? '<div>' + esc(t('vatNumber')) + ': <b dir="ltr">' + esc(inv.vatNumber) + '</b></div>' : '') +
      '<div class="kind">' + esc(inv.taxInvoice ? t('taxInvoice') : t('orderReceipt')) + '</div></div>' +
      '<div class="meta"><span>' + esc(t('invNo')) + ': <b>#' + esc(inv.no) + '</b></span><span>' + esc(inv.date) + ' • ' + esc(inv.time) + '</span>' +
      '<span>' + T.icon + ' ' + esc(P.ORDER_TYPES[order.type] ? t('type_' + order.type) : T.label) + '</span></div>' +
      (cust.length ? '<div class="meta" style="margin-top:0">' + cust.map((x) => '<span>' + x + '</span>').join('') + '</div>' : '') +
      '<table><thead><tr><th>' + esc(t('invItem')) + '</th><th class="n">' + esc(t('invQty')) + '</th><th class="n">' + esc(t('invPrice')) + '</th><th class="n">' + esc(t('invLineTotal')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sum"><div><span>' + esc(t('subtotal')) + '</span><span>' + P.fmt(priced.subtotal) + ' ' + cur + '</span></div>' +
      (priced.discount ? '<div><span>' + esc(t('discount')) + (priced.coupon ? ' (' + esc(priced.coupon.code) + ')' : '') + '</span><span>−' + P.fmt(priced.discount) + ' ' + cur + '</span></div>' : '') +
      (priced.deliveryFee ? '<div><span>' + esc(t('delivery')) + '</span><span>' + P.fmt(priced.deliveryFee) + ' ' + cur + '</span></div>' : '') +
      '<div><span>' + esc(t('beforeVat')) + '</span><span>' + P.fmt(inv.beforeVat) + ' ' + cur + '</span></div>' +
      '<div><span>' + esc(t('vatAmount')) + ' ' + inv.vatRate + '%' + (inv.pricesIncludeVat ? ' (' + esc(t('invIncluded')) + ')' : '') + '</span><span>' + P.fmt(inv.vatAmount) + ' ' + cur + '</span></div>' +
      '<div class="tot"><span>' + esc(t('totalInclVat')) + '</span><span>' + P.fmt(inv.total) + ' ' + cur + '</span></div></div>' +
      (order.note ? '<p>📝 ' + esc(order.note) + '</p>' : '') +
      (qr ? '<div class="qr">' + qr + '<p>' + esc(t('invScan')) + '</p></div>' : '') +
      '<div class="ft">' + esc(t('invThanks')) + '<br><a href="https://wa.me/966552721966">' + esc(t('designCredit')) + ' <b>zarraqai</b></a></div>' +
      '</div><script>/* افتح الملف واطبعه أو احفظه PDF من المتصفح */</' + 'script></body></html>';
  }

  function file(store, order, priced, meta) {
    const inv = invoiceData(store, order, priced, meta);
    const name = 'invoice-' + (inv.no || 'order') + '.html';
    return new File([html(store, order, priced, meta)], name, { type: 'text/html;charset=utf-8' });
  }

  function download(store, order, priced, meta) {
    const f = file(store, order, priced, meta);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return f;
  }

  function canShare(store, order, priced, meta) {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file(store, order, priced, meta)] })); }
    catch (e) { return false; }
  }

  async function share(store, order, priced, meta) {
    const f = file(store, order, priced, meta);
    const lang = langOf(order, meta);
    await navigator.share({ files: [f], title: f.name, text: P.t(lang, 'invShareText', { no: (meta && meta.no) || '', shop: P.loc(store, 'name', lang) }) });
  }

  function print(store, order, priced, meta) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;inset-inline-start:-9999px';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html(store, order, priced, meta)); f.contentDocument.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(() => f.remove(), 60000); };
    (f.contentDocument.fonts ? f.contentDocument.fonts.ready : Promise.resolve()).then(() => setTimeout(go, 250));
  }

  /* معاينة بنفس عرض الطابعة الحرارية داخل إطار بعرض mm الحقيقي */
  function previewHTML(store, order, priced, meta) {
    const W = settings(store).thermalWidth;
    const src = html(store, order, priced, meta).replace(/"/g, '&quot;');
    return '<div style="text-align:center"><div style="font-size:12px;color:var(--muted,#777);margin-bottom:6px">' + esc(P.t(langOf(order, meta), 'invPreview')) + ' ' + W + 'mm</div>' +
      '<iframe title="' + esc(P.t(langOf(order, meta), 'previewInvoice')) + '" srcdoc="' + src + '" style="width:' + W + 'mm;max-width:100%;height:520px;border:1px solid #ddd;border-radius:8px;background:#fff"></iframe></div>';
  }

  window.ZQInvoice = { settings, invoiceData, html, file, download, canShare, share, print, previewHTML };
})();
