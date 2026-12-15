# قوائم zarraqai

كل القوائم الإلكترونية (منيو) **البسيطة** (صفحة بسلة وواتساب، بلا خادم) في مستودع واحد على GitHub Pages.

- الفهرس: https://stooooof1.github.io/menus/
- قائمة كل محل: `https://stooooof1.github.io/menus/<store-slug>/`

## البنية

```
index.html      فهرس القوائم (يقرأ menus.json)
menus.json      قائمة المحلات
.nojekyll
shared/         كود القالب المشترك بين كل القوائم (css و js)
<store-slug>/   مجلد لكل محل: index.html و menu.json و images/ و print.html و menu.pdf
```

## إضافة محل

1. أنشئ مجلد `<store-slug>/` بحروف لاتينية صغيرة وشرطات (`star-pizza`).
2. أضف سطره في `menus.json`:

```json
{ "slug": "star-pizza", "name": "ستار بيتزا", "type": "restaurant", "city": "المدينة المنورة",
  "logo": "🍕", "logoImage": "", "color": "#C0392B", "products": 42, "hasPrint": true,
  "added": "2026-12-15", "updated": "2026-12-15", "visible": true }
```

- `type`: `restaurant` أو `cafe` أو `grocery` أو `chicken` أو `sweets`.
- `logoImage`: مسار داخل مجلد المحل (مثل `images/logo.webp`)، أو اتركه فارغًا ليظهر `logo`.
- `hasPrint`: `true` إن كان في المجلد `menu.pdf`.
- `visible: false` يخفي المحل من الفهرس ويبقى رابطه يعمل.

3. ادفع التغييرات، فيتحدّث الموقع خلال دقيقة أو دقيقتين.

تعديل `shared/` يؤثر في كل القوائم، فافحص قائمتين على الأقل قبل دفعه.

## صفحة المتابعة

`track/` صفحة مستقلة (غير مرتبطة من الفهرس) لمتابعة التواصل مع كل محل: تم المراسلة، تمت الزيارة، رفض، لا استجابة، مع ملاحظة ورابط رسالة العرض على واتساب.
تقرأ `menus.json` تلقائيًا، والحالات تُحفظ في متصفح صاحبها فقط (مع نسخة احتياطية واسترجاع)، فلا تظهر لأحد غيره.
