// خاص بمكان وجبة: أصناف الشاورما (القسم c1) تتوفر من العصر حتى منتصف الليل بتوقيت المدينة
(function () {
  var CAT = 'c1', LAT = 24.4686, LNG = 39.6142, TZ = 3;
  var rad = Math.PI / 180;
  // وقت العصر (المذهب الجمهوري: ظل الشيء مثله + ظل الزوال) بالساعات المحلية لتاريخ معيّن
  function asr(y, m, d) {
    var jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * ((m <= 2 ? m + 12 : m) + 1)) + d - 1524.5;
    if (m <= 2) jd = Math.floor(365.25 * (y - 1 + 4716)) + Math.floor(30.6001 * (m + 13)) + d - 1524.5;
    var B = 2 - Math.floor(Math.floor((m <= 2 ? y - 1 : y) / 100)) + Math.floor(Math.floor((m <= 2 ? y - 1 : y) / 100) / 4);
    jd += B;
    var D = jd - 2451545.0, g = (357.529 + 0.98560028 * D) % 360, q = (280.459 + 0.98564736 * D) % 360;
    var L = (q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad)) % 360, e = 23.439 - 0.00000036 * D;
    var RA = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) / rad / 15;
    RA = ((RA % 24) + 24) % 24;
    var decl = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) / rad;
    var eqt = q / 15 - RA; eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
    var noon = 12 + TZ - LNG / 15 - eqt;
    var alt = Math.atan(1 / (1 + Math.tan(Math.abs(LAT - decl) * rad))) / rad;
    var ha = Math.acos((Math.sin(alt * rad) - Math.sin(LAT * rad) * Math.sin(decl * rad)) / (Math.cos(LAT * rad) * Math.cos(decl * rad))) / rad / 15;
    return noon + ha;
  }
  // الوقت الحالي بتوقيت المدينة (UTC+3) مهما كانت منطقة جهاز الزبون
  var n = new Date(Date.now() + TZ * 3600000);
  var y = n.getUTCFullYear(), mo = n.getUTCMonth() + 1, d = n.getUTCDate();
  var now = n.getUTCHours() + n.getUTCMinutes() / 60 + n.getUTCSeconds() / 3600;
  var a = Math.ceil(asr(y, mo, d) * 60) / 60; // تقريب لأعلى دقيقة
  var hh = Math.floor(a), mm = Math.round((a - hh) * 60);
  var label = (hh > 12 ? hh - 12 : hh) + ':' + (mm < 10 ? '0' : '') + mm;
  var open = now >= a; // حتى منتصف الليل: بعده يبدأ يوم جديد والعصر لم يأتِ
  window.__shawarma = { open: open, asr: label };
  if (open) {
    setTimeout(function () { location.reload(); }, (24 - now) * 3600000 + 2000);
    return;
  }
  setTimeout(function () { location.reload(); }, (a - now) * 3600000 + 2000);
  var _fetch = window.fetch;
  window.fetch = function (url, opt) {
    return _fetch.apply(this, arguments).then(function (r) {
      if (!/menu\.json(\?|$)/.test(String(url)) || !r.ok) return r;
      return r.clone().json().then(function (m) {
        var ids = {};
        m.products.forEach(function (p) {
          if (p.categoryId !== CAT) return;
          ids[p.id] = 1; p.available = false;
          p.desc = '🕒 تتوفر بعد العصر (' + label + ' م)' + (p.desc ? ' · ' + p.desc : '');
        });
        m.products.forEach(function (p) { if (ids[p.id]) p.order = 9000 + p.order; });
        m.categories.forEach(function (c) { if (c.id === CAT) { c.name += ' (بعد العصر)'; c.order = 99; } });
        // إزالة أصناف الشاورما من السلة المحفوظة إن بقيت من الليلة الماضية
        try {
          var k = 'zmenu:' + location.pathname + ':cart', c = JSON.parse(localStorage.getItem(k)) || [];
          localStorage.setItem(k, JSON.stringify(c.filter(function (l) { return !ids[l.id]; })));
        } catch (e) {}
        return new Response(JSON.stringify(m), { status: 200, headers: { 'Content-Type': 'application/json' } });
      });
    });
  };
})();
