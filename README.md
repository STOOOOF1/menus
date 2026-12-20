# قوائم zarraqai

كل القوائم الإلكترونية (منيو) **البسيطة** (صفحة بسلة وواتساب، بلا خادم) في مستودع واحد على GitHub Pages.

- الفهرس: https://stoooof1.github.io/menus/
- قائمة كل محل: `https://stoooof1.github.io/menus/<store-slug>/`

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

صفحة المتابعة المعتمدة سحابية على Netlify: https://zarraqai-track.netlify.app/
(حفظ سحابي مشترك بين الأجهزة، وتقرأ `menus.json` من هذا المستودع).
رابط `track/` القديم على GitHub Pages يحوّل إليها مباشرة، وبيانات المتصفح
القديمة تُنزَّل نسخة احتياطية من `track/?backup=1` وتُسترجع في السحابية،
والنسخة القديمة كاملة محفوظة في `track/legacy.html` للنسخ الاحتياطي فقط.

## مكتبة الصور الجاهزة

`shared/library/` صور موحّدة الأسلوب للأصناف المتكررة (كبدة، تونة، برجر، عصيرات…)، تُستعمل لأي منتج ليس له صورة من المحل.

- `catalog.json`: الأصناف، وكلمات مطابقتها، ووصف التوليد، وهل صورتها جاهزة.
- صفحة المكتبة (لتوليد الناقص بنسخ الأوصاف): https://stoooof1.github.io/menus/shared/library/
- الأداة `tools/library.py`:
  - `ingest <مجلد>` يُدخل الصور المولّدة (اسم الملف رقم الصنف مثل `07.png`).
  - `apply --all` يربط منتجات كل المنيوهات التي بلا صورة بصورة المكتبة (`imageSource: "library"`)، ولا يلمس صور المحل.
  - `export <menu.json> <images>` للمنيو المركّبة: ينسخ الصور إلى مجلدها.
  - `stats` التغطية، والأصناف المتكررة التي لم تدخل المكتبة بعد.
