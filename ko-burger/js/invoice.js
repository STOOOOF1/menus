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
      pricesIncludeVat: P.pricesIncludeVat(store)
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

  function qrPayload(store, inv) {
    /* بيانات الفاتورة الأساسية نصيًا حتى يقرأها أي ماسح دون خادم */
    return [store.name || '', inv.vatNumber ? 'الرقم الضريبي: ' + inv.vatNumber : '', 'فاتورة: ' + inv.no,
      inv.date + ' ' + inv.time, 'قبل الضريبة: ' + P.fmt(inv.beforeVat), 'الضريبة ' + inv.vatRate + '%: ' + P.fmt(inv.vatAmount),
      'الإجمالي: ' + P.fmt(inv.total) + ' ' + (store.currency || 'ر.س')].filter(Boolean).join('\n');
  }

  function html(store, order, priced, meta) {
    const inv = invoiceData(store, order, priced, meta);
    const cur = store.currency || 'ر.س';
    const T = P.ORDER_TYPES[order.type] || { label: order.type, icon: '' };
    const c = order.customer || {};
    const color = /^#[0-9a-fA-F]{6}$/.test(store.primaryColor || '') ? store.primaryColor : '#5B6B4C';
    const logo = store.logoImage && /^(https?:|data:image\/)/.test(store.logoImage)
      ? '<img src="' + esc(store.logoImage) + '" alt="" style="width:64px;height:64px;object-fit:contain;border-radius:14px">'
      : '<div style="font-size:44px;line-height:1">' + esc(store.logo || '🍽️') + '</div>';
    let qr = '';
    try { if (window.ZQ && ZQ.qrSVG) qr = ZQ.qrSVG(qrPayload(store, inv), { color: '#000000' }); } catch (e) { qr = ''; }
    const rows = priced.lines.map((l) => {
      const opts = Object.keys(l.options || {}).map((k) => l.options[k]).join('، ');
      const adds = (l.addons || []).map((a) => a.name + (a.price ? ' (+' + P.fmt(a.price) + ')' : '')).join('، ');
      const sub = [l.size, opts, adds, l.note].filter(Boolean).join(' • ');
      return '<tr><td><b>' + esc(l.name) + '</b>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</td>' +
        '<td class="n">' + l.qty + '</td><td class="n">' + P.fmt(l.unit) + '</td><td class="n"><b>' + P.fmt(l.total) + '</b></td></tr>';
    }).join('');
    const cust = [c.name ? 'الاسم: ' + esc(c.name) : '', c.phone ? 'الجوال: <span dir="ltr">' + esc(c.phone) + '</span>' : '',
      order.type === 'delivery' && c.address ? 'العنوان: ' + esc(c.address) : '',
      order.type === 'tables' && order.table ? 'طاولة: ' + esc(order.table) : '',
      order.car ? 'السيارة: ' + esc([order.car.brand, order.car.color, order.car.plate ? 'لوحة ' + order.car.plate : ''].filter(Boolean).join(' • ')) : '',
      order.payment ? 'الدفع: ' + esc(P.PAYMENT[order.payment] || order.payment) : ''].filter(Boolean);
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + (inv.taxInvoice ? 'فاتورة ضريبية مبسطة' : 'إيصال طلب') + ' #' + esc(inv.no) + ' — ' + esc(store.name || '') + '</title><style>' +
      'body{font-family:Tajawal,system-ui,sans-serif;background:#f3f1ec;color:#1c2321;margin:0;padding:18px}' +
      '.inv{max-width:560px;margin:auto;background:#fff;border-radius:18px;padding:26px 22px;box-shadow:0 8px 30px rgba(0,0,0,.08)}' +
      '.hd{text-align:center;border-bottom:2px dashed #e3e7e5;padding-bottom:14px}h1{margin:8px 0 2px;font-size:24px}' +
      '.kind{display:inline-block;margin-top:8px;padding:4px 14px;border-radius:99px;background:' + color + ';color:#fff;font-weight:800;font-size:14px}' +
      '.meta{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;color:#555;font-size:14px;margin:14px 0}' +
      'table{width:100%;border-collapse:collapse;font-size:15px}th{text-align:right;color:#666;font-size:13px;border-bottom:2px solid #eee;padding:8px 4px}' +
      'td{padding:10px 4px;border-bottom:1px solid #f0f0f0;vertical-align:top}.n{text-align:left;white-space:nowrap}.sub{color:#777;font-size:13px;margin-top:2px}' +
      '.sum{margin-top:14px;font-size:15px}.sum div{display:flex;justify-content:space-between;padding:5px 0}.sum .tot{font-size:20px;font-weight:800;color:' + color + ';border-top:2px solid #eee;margin-top:6px;padding-top:10px}' +
      '.qr{text-align:center;margin-top:18px}.qr svg{width:150px;height:150px}.qr p{color:#777;font-size:12px;margin:6px 0 0}' +
      '.ft{text-align:center;color:#999;font-size:12px;margin-top:16px}.ft a{color:#999;text-decoration:none}' +
      '@media print{body{background:#fff;padding:0}.inv{box-shadow:none;border-radius:0;max-width:none}}' +
      '</style></head><body><div class="inv"><div class="hd">' + logo + '<h1>' + esc(store.name || '') + '</h1>' +
      (inv.vatNumber ? '<div>الرقم الضريبي: <b dir="ltr">' + esc(inv.vatNumber) + '</b></div>' : '') +
      '<div class="kind">' + (inv.taxInvoice ? 'فاتورة ضريبية مبسطة' : 'إيصال طلب') + '</div></div>' +
      '<div class="meta"><span>رقم الفاتورة: <b>#' + esc(inv.no) + '</b></span><span>' + esc(inv.date) + ' • ' + esc(inv.time) + '</span>' +
      '<span>' + T.icon + ' ' + esc(T.label) + '</span></div>' +
      (cust.length ? '<div class="meta" style="margin-top:0">' + cust.map((x) => '<span>' + x + '</span>').join('') + '</div>' : '') +
      '<table><thead><tr><th>الصنف</th><th class="n">الكمية</th><th class="n">السعر</th><th class="n">المجموع</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sum"><div><span>المجموع</span><span>' + P.fmt(priced.subtotal) + ' ' + cur + '</span></div>' +
      (priced.discount ? '<div><span>الخصم' + (priced.coupon ? ' (' + esc(priced.coupon.code) + ')' : '') + '</span><span>−' + P.fmt(priced.discount) + ' ' + cur + '</span></div>' : '') +
      (priced.deliveryFee ? '<div><span>التوصيل</span><span>' + P.fmt(priced.deliveryFee) + ' ' + cur + '</span></div>' : '') +
      '<div><span>المجموع قبل الضريبة</span><span>' + P.fmt(inv.beforeVat) + ' ' + cur + '</span></div>' +
      '<div><span>ضريبة القيمة المضافة ' + inv.vatRate + '%' + (inv.pricesIncludeVat ? ' (مضمّنة في الأسعار)' : '') + '</span><span>' + P.fmt(inv.vatAmount) + ' ' + cur + '</span></div>' +
      '<div class="tot"><span>الإجمالي شامل الضريبة</span><span>' + P.fmt(inv.total) + ' ' + cur + '</span></div></div>' +
      (order.note ? '<p>📝 ' + esc(order.note) + '</p>' : '') +
      (qr ? '<div class="qr">' + qr + '<p>امسح لعرض بيانات الفاتورة الأساسية</p></div>' : '') +
      '<div class="ft">شكرًا لطلبكم 🌷<br><a href="https://wa.me/966552721966">تصميم: <b>zarraqai</b></a></div>' +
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
    await navigator.share({ files: [f], title: f.name, text: 'فاتورة طلب #' + ((meta && meta.no) || '') + ' من ' + (store.name || '') });
  }

  window.ZQInvoice = { settings, invoiceData, html, file, download, canShare, share };
})();
