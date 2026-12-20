/* ZARRAQAI — توليد المنيو الورقية ولوحات QR من المنيو نفسها */
(function () {
  'use strict';
  const { $, esc, P } = ZQ;
  const qs = new URLSearchParams(location.search);
  const kind = document.body.dataset.print; // menu | sign
  const app = $('#print');

  async function boot() {
    let menu;
    try { await ZQ.api.init(); menu = await ZQ.api.menu(); }
    catch (e) { app.innerHTML = '<div style="text-align:center;padding:60px 20px"><h3>تعذّر تحميل المنيو</h3><p>' + esc(e.message) + '</p><button class="pb" onclick="location.reload()">إعادة المحاولة</button></div>'; return; }
    const store = menu.store;
    ZQ.applyStore(store); document.documentElement.removeAttribute('data-theme');
    const pb = $('#pv-bar'); if (pb) pb.remove();
    document.title = (kind === 'menu' ? 'منيو ' : 'لوحة QR — ') + (store.name || '');
    if (kind === 'menu') renderMenu(menu); else renderSign(menu);
    if (document.fonts) await document.fonts.ready;
    document.body.dataset.ready = '1';
  }
  const logoHTML = (s) => '<div class="mlogo">' + (s.logoImage ? '<img src="' + esc(s.logoImage) + '" alt="">' : esc(s.logo || '🍽️')) + '</div>';
  const credit = () => '<a class="credit" href="https://wa.me/966552721966">تصميم: <b>zarraqai</b> ' + ZQ.WA_ICON + '</a>';
  const qrColor = (store) => ZQ.qrInk(store);
  const toolbar = (links, active, note) => '<div class="tb">' + links.map((l) => '<a href="' + l[0] + '" class="' + (l[0] === active ? 'on' : '') + '">' + l[1] + '</a>').join('') +
    '<button class="pb" onclick="print()">🖨️ طباعة / حفظ PDF</button>' + (note ? '<small>' + note + '</small>' : '') + '</div>';

  /* ───── المنيو الورقية ───── */
  function renderMenu(menu) {
    const s = menu.store, ps = ZQ.printSettings(s), f = ['a4', 'a5', 'fold'].indexOf(qs.get('f')) > -1 ? qs.get('f') : (['a4', 'a5', 'fold'].indexOf(ps.format) > -1 ? ps.format : 'a4');
    const cats = (menu.categories || []).filter((c) => !c.hidden).sort((a, b) => a.order - b.order);
    const prods = (menu.products || []).filter((p) => !p.hidden).sort((a, b) => a.order - b.order);
    const n = prods.length;
    const draft = ps.showPrices && prods.some((p) => p.needsReview || P.minPrice(p) === null);
    const url = ZQ.siteUrl(s);
    const qr = ZQ.qrSVG(url, { ecc: 'H', margin: 2, color: qrColor(s) });
    const item = (p) => {
      const mp = P.minPrice(p);
      const sizes = (p.sizes || []).length > 1 ? '<div class="sz">' + p.sizes.map((z) => esc(z.name) + (ps.showPrices ? ' <b>' + P.fmt(z.price) + '</b>' : '')).join(' • ') + '</div>' : '';
      const paid = (p.addons || []).filter((a) => Number(a.price) > 0);
      const add = paid.length ? '<div class="d">إضافات: ' + paid.map((a) => esc(a.name) + (ps.showPrices ? ' +' + P.fmt(a.price) : '')).join('، ') + '</div>' : '';
      const tags = P.badgesOf(p).map((b) => b === 'popular' ? '<span class="tg">الأكثر طلبًا</span>' : b === 'new' ? '<span class="tg nw">جديد</span>' : '<span class="tg">' + esc(b) + '</span>').join('');
      const price = !ps.showPrices ? '' : p.needsReview || mp === null ? '<span class="pr ask">اسأل عن السعر</span>' : '<span class="pr">' + ((p.sizes || []).length > 1 ? '<small>من </small>' : '') + P.fmt(mp) + ' <small>' + esc(s.currency || 'ر.س') + '</small></span>';
      const img = ps.showImages && p.image ? '<img class="pimg" src="' + esc(p.image) + '" alt="">' : '';
      const cal = ps.showCalories && p.calories ? '<div class="d cal">' + esc(p.calories) + ' سعرة</div>' : '';
      return '<div class="mi' + (p.available === false ? ' out' : '') + '">' + img + '<div class="mib"><div class="r"><span class="n">' + esc(p.name) + tags + '</span><span class="dots"></span>' + price + '</div>' +
        (p.desc ? '<div class="d">' + esc(p.desc) + '</div>' : '') + cal + sizes + add + '</div></div>';
    };
    const catHTML = (c, list) => '<section class="mcat' + (list.length > 12 ? ' long' : '') + '"><h2>' + esc(c.icon || '') + ' ' + esc(c.name) + '</h2>' + list.map(item).join('') + '</section>';
    const body = cats.map((c) => { const l = prods.filter((p) => p.categoryId === c.id); return l.length ? catHTML(c, l) : ''; }).join('');
    const info = [s.hours ? '🕒 ' + esc(s.hours) : '', s.whatsapp && s.whatsapp !== '966500000000' ? '📞 <span dir="ltr">+' + esc(s.whatsapp) + '</span>' : ''].filter(Boolean).map((x) => '<span>' + x + '</span>').join('');
    const foot = '<div class="mf"><div class="info">' + info + '</div>' + credit() + '</div>' + (s.vatIncluded !== false ? '<div class="vatn">الأسعار بال' + esc(s.currency || 'ر.س') + ' وشاملة ضريبة القيمة المضافة</div>' : '<div class="vatn">الأسعار لا تشمل ضريبة القيمة المضافة 15%</div>');
    const draftBar = draft ? '<div class="draft">مسودة — بعض الأسعار غير محددة («اسأل عن السعر»)، راجعها قبل الطباعة النهائية</div>' : '';
    const links = [['?f=a4', 'A4'], ['?f=a5', 'A5'], ['?f=fold', 'مطوية']];
    let pageCSS, html;
    if (f === 'fold') {
      pageCSS = '@page{size:A4 landscape;margin:0}';
      const cover = '<div class="panel cover">' + logoHTML(s) + '<h1>' + esc(s.name) + '</h1>' + (s.tagline ? '<p>' + esc(s.tagline) + '</p>' : '') + '</div>';
      const back = '<div class="panel back"><h3>اطلب من جوالك</h3><div class="qr">' + qr + '</div><div class="info">' + (s.hours ? '🕒 ' + esc(s.hours) + '<br>' : '') + (s.whatsapp && s.whatsapp !== '966500000000' ? '📞 <span dir="ltr">+' + esc(s.whatsapp) + '</span><br>' : '') + '<span dir="ltr" style="font-size:8.5pt">' + esc(url) + '</span></div>' + credit() + '</div>';
      const inner = '<div class="panel" style="grid-column:1/3;padding:9mm 11mm">' + draftBar + '<div class="cols" style="column-count:' + (ps.columns > 0 ? ps.columns : 2) + ';column-gap:22mm">' + body + '</div>' + foot + '</div>';
      html = '<div class="page fold">' + back + cover + '</div><div class="page fold" style="grid-template-columns:1fr">' + inner + '</div>';
      document.title += ' (مطوية)';
    } else {
      const a5 = f === 'a5';
      const cols = ps.columns > 0 ? ps.columns : (a5 ? (n > 8 ? 2 : 1) : (n <= 10 ? 1 : n <= 34 ? 2 : 3));
      pageCSS = '@page{size:' + (a5 ? 'A5' : 'A4') + ';margin:0}';
      html = '<div class="page menu-page ' + f + '"><header class="mh">' + logoHTML(s) + '<div class="grow"><h1>' + esc(s.name) + '</h1>' + (s.tagline ? '<p>' + esc(s.tagline) + '</p>' : '') + '</div>' +
        '<div class="mqr"><div class="qr">' + qr + '</div>اطلب من جوالك</div></header>' + draftBar + '<div class="cols c' + cols + '">' + body + '</div>' + foot + '</div>';
    }
    app.innerHTML = toolbar(links, '?f=' + f, f === 'fold' ? 'اطبع على الوجهين واقلب على الحافة القصيرة' : '') + '<style>' + pageCSS + '</style>' + html;
  }

  /* ───── لوحة الكاشير وبطاقات الطاولات والملصقات ───── */
  function ctaText(s) {
    const inv = (ZQ.qrSettings(s).invite || '').trim();
    if (inv) return esc(inv).replace(/\n/g, '<br>');
    const t = s.orderTypes || {};
    if (t.curbside && !t.delivery) return 'اطلب وأنت في سيارتك 🚗<br>واستلم بدون نزول';
    if (t.tables) return 'امسح واطلب من طاولتك 🍽️';
    if (t.delivery && !t.pickup) return 'اطلب ويوصلك لين بابك 🛵';
    if (t.pickup) return 'اطلب من جوالك<br>واستلم بدون انتظار';
    return 'امسح الرمز وتصفّح المنيو';
  }
  function renderSign(menu) {
    const s = menu.store, k = ['cashier', 'table', 'sticker'].indexOf(qs.get('k')) > -1 ? qs.get('k') : (['cashier', 'table', 'sticker'].indexOf(ZQ.qrSettings(s).kind) > -1 ? ZQ.qrSettings(s).kind : 'cashier');
    const url = ZQ.siteUrl(s);
    const color = qrColor(s);
    const links = [['?k=cashier', 'لوحة الكاشير A5'], ['?k=table', 'بطاقات الطاولات'], ['?k=sticker', 'ملصقات 7×7']];
    let pageCSS, html;
    if (k === 'cashier') {
      pageCSS = '@page{size:A5;margin:0}';
      html = '<div class="page sign"><div class="sg-h">' + logoHTML(s) + '<h1>' + esc(s.name) + '</h1></div><div class="sg-qr"><div class="qr">' + ZQ.qrSVG(url, { ecc: 'H', margin: 4, color }) + '</div></div>' +
        '<div class="sg-cta">' + ctaText(s) + '</div><div class="sg-steps"><span><i>1</i> امسح</span><span><i>2</i> اختر</span><span><i>3</i> أرسل الطلب</span></div><div class="sg-url">' + esc(url.replace(/^https:\/\//, '').replace(/\/$/, '')) + '</div><div class="sg-f">' + credit() + '</div></div>';
    } else if (k === 'table') {
      pageCSS = '@page{size:100mm 150mm;margin:0}';
      /* بطاقة لكل طاولة من store.tables (عدد + أسماء اختيارية)، ورابطها siteUrl+?table=N */
      let list = P.tableList(s);
      if (!list.length && s.orderTypes && s.orderTypes.tables) list = Array.from({ length: 10 }, (_, i) => ({ no: i + 1, name: '', display: String(i + 1) }));
      const card = (tb) => {
        const u = tb ? P.tableUrl(url, tb.no) : url;
        const title = tb ? (tb.name ? '<small>طاولة ' + tb.no + '</small> ' + esc(tb.name) : '<small>طاولة</small> ' + tb.no) : 'المنيو';
        return '<div class="page tcard"><div class="tc-h"><div class="nm">' + esc(s.name) + '</div><div class="tn"' + (tb ? '' : ' style="font-size:20pt"') + '>' + title + '</div></div>' +
          '<div class="tc-qr"><div class="qr">' + ZQ.qrSVG(u, { ecc: 'H', margin: 4, color }) + '</div></div><div class="tc-cta">' + (tb ? 'امسح واطلب، وطلبك يوصل لطاولتك' : ctaText(s)) + '</div>' +
          (tb ? '<div class="tc-url" dir="ltr">' + esc(u.replace(/^https:\/\//, '')) + '</div>' : '') + '<div class="tc-f">' + credit() + '</div></div>';
      };
      html = list.length ? list.map(card).join('') : card(null);
    } else {
      pageCSS = '@page{size:A4;margin:0}';
      const one = '<div class="st1"><div class="qr">' + ZQ.qrSVG(url, { ecc: 'H', margin: 3, color }) + '</div><b>' + esc(s.name) + '</b><small>امسح واطلب من جوالك</small></div>';
      html = '<div class="page stick">' + Array(6).fill(one).join('') + '</div>';
    }
    app.innerHTML = toolbar(links, '?k=' + k, 'الرمز يفتح: ' + esc(url)) + '<style>' + pageCSS + '</style>' + html;
  }

  boot();
})();
