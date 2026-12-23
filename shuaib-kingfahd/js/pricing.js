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


  /* ───────── اللغات: العربية افتراضيًا، الإنجليزية، الأردية ─────────
     القاموس هنا لأن pricing مشترك بين المتصفح والخادم: رسالة الواتساب
     وأخطاء التحقق تخرج بلغة الزبون من أي جهة. أسماء المنتجات والأقسام
     ترجمات اختيارية في البيانات (nameEn/nameUr) وغيابها يُبقي العربية. */
  const LANGS = ['ar', 'en', 'ur'];
  const LANG_NAMES = { ar: 'العربية', en: 'English', ur: 'اردو' };
  const I18N = {
    ar: {
      menu: 'المنيو', openNow: 'مفتوح الآن', closedNow: 'مغلق الآن', ourLocation: 'موقعنا', whatsapp: 'واتساب',
      closedNotice: 'المحل مغلق الآن، تقدر تتصفح المنيو ونستقبل طلبك وقت الفتح',
      searchMenu: 'ابحث في المنيو', searchPh: 'ابحث عن صنف…', clearSearch: 'مسح البحث', categories: 'الأقسام',
      available: 'متاح: ', yourTableOrder: 'طلبك على', table: 'طاولة', viewCart: 'عرض السلة',
      menuPreparing: 'المنيو قيد التجهيز', menuPreparingSub: 'نضيف الأصناف قريبًا، ارجع لنا بعد شوي',
      notFound: 'ما لقينا «{q}»', tryAnother: 'جرّب كلمة أخرى أو تصفّح الأقسام', showAll: 'عرض كل المنيو',
      other: 'أخرى', items: 'صنف', soldOut: 'نفد', popular: 'الأكثر طلبًا', newBadge: 'جديد ✨',
      askPrice: 'اسأل عن السعر', startsFrom: 'يبدأ من', kcal: 'سعرة', kcalFull: 'سعرة حرارية',
      add: 'أضف', increase: 'زيادة', decrease: 'إنقاص', qtyInCart: 'كمية {name} في السلة',
      size: 'الحجم', required: 'مطلوب', chooseOne: 'اختر واحدًا', addons: 'إضافات', optional: 'اختياري',
      prefs: 'تفضيلات', free: 'مجاني', freePlural: 'مجانية', itemNote: 'ملاحظة على الصنف', itemNotePh: 'مثال: سكر خفيف',
      unavailableNow: 'غير متوفر حاليًا', addToCart: 'أضف للسلة', addedToCart: 'أُضيف «{name}» للسلة',
      closedToast: 'المحل مغلق الآن، نستقبل طلبك وقت الفتح',
      askPriceWa: 'السلام عليكم، كم سعر «{name}»؟', hello: 'السلام عليكم',
      cart: 'السلة', cartEmpty: 'سلتك فاضية', cartEmptySub: 'اختر من المنيو وأضف اللي يعجبك', browseMenu: 'تصفّح المنيو',
      delete: 'حذف', orderType: 'نوع الطلب', noOrderType: 'لم يُفعّل المحل أي نوع للطلب بعد',
      paymentMethod: 'طريقة الدفع', onReceipt: 'عند الاستلام', onHandover: 'عند التسليم',
      couponCode: 'كود الخصم', couponPh: 'أدخل الكود', apply: 'تطبيق', remove: 'إزالة', couponApplied: 'تم تطبيق {code}',
      writeCodeFirst: 'اكتب الكود أولًا', couponOk: 'تم تطبيق كود الخصم',
      orderNote: 'ملاحظة للطلب', orderNotePh: 'أي تفاصيل تحب نعرفها',
      subtotal: 'المجموع', discount: 'الخصم', delivery: 'التوصيل', vat: 'ضريبة القيمة المضافة', total: 'الإجمالي',
      pricesIncludeVat: 'الأسعار شاملة الضريبة', minDelivery: 'الحد الأدنى لطلب التوصيل',
      closedNoOrder: 'المحل مغلق الآن، لا يمكن إرسال الطلب', sending: 'جارٍ إرسال الطلب…',
      tableNo: 'رقم الطاولة', name: 'الاسم', namePh: 'اسمك الكريم', phone: 'رقم الجوال',
      deliveryAddress: 'عنوان التوصيل', addressPh: 'الحي، الشارع، رقم المنزل، علامة مميزة', deliveryFee: 'رسوم التوصيل',
      carBrand: 'اختر ماركة سيارتك', brandSearchPh: 'ابحث عن ماركة: تويوتا، Kia…', otherBrand: 'أخرى', otherBrandSub: 'إدخال حر', writeBrand: 'اكتب اسم الماركة',
      carModel: 'موديل السيارة', carModelPh: 'مثال: كامري 2024', brandNoMatch: 'لا ماركة بهذا الاسم — اختر «أخرى» واكتبها بنفسك',
      carColor: 'لون السيارة', otherColor: '🎨 لون آخر', writeColor: 'اكتب اللون', plate: 'رقم اللوحة', platePh: 'مثال: أ ب ج 1234',
      example5: 'مثال: 5',
      doneTitle: 'تم استلام طلبك', doneSub: 'الإجمالي {total}. أرسل الطلب على واتساب المحل ليصلهم بالتفاصيل والفاتورة كاملة.',
      sendWa: 'أرسل الطلب والفاتورة على واتساب', printInvoice: '🖨️ طباعة الفاتورة', previewInvoice: '👁️ معاينة الفاتورة',
      downloadInvoice: '🧾 تحميل الفاتورة', shareInvoice: '📤 مشاركة ملف الفاتورة (واتساب)',
      invoiceDownloadFail: 'تعذّر تحميل الفاتورة', shareFail: 'تعذّرت المشاركة، حمّل الفاتورة وأرفقها يدويًا',
      autoDownloaded: 'حُمّلت فاتورتك تلقائيًا، وزر التحميل فوق إن احتجتها مرة أخرى.',
      pressDownload: 'اضغط «تحميل الفاتورة» لحفظ فاتورتك.',
      arrivedAsk: '🚗 إذا وصلت عند المحل اضغط الزر ونطلع لك الطلب', arrived: 'وصلت 🚗',
      arrivedOk: '✓ وصلهم تنبيه وصولك، الطلب في الطريق إليك', tellWaToo: 'بلّغهم على واتساب أيضًا',
      arrivedToast: 'تم تبليغ المحل بوصولك', arrivedWa: 'وصلت 🚗 طلب رقم #{no}',
      newOrder: 'طلب جديد', loadFail: 'تعذّر تحميل المنيو', checkConn: 'تحقق من الاتصال وحاول مرة أخرى', retry: 'إعادة المحاولة',
      adminPanel: 'لوحة التحكم', designCredit: 'تصميم:', close: 'إغلاق', confirm: 'تأكيد', cancel: 'إلغاء',
      previewBar: '👁️ معاينة تجريبية: جرّب كل شيء، والحفظ والطلبات في متصفحك فقط', reset: 'إعادة الضبط',
      resetAsk: 'مسح بيانات المعاينة والعودة للمنيو الأصلية؟', wipe: 'امسح',
      type_delivery: 'توصيل', type_pickup: 'استلام من المحل', type_dinein: 'محلي', type_tables: 'طاولة', type_curbside: 'في السيارة',
      cta_delivery: 'أرسل طلب التوصيل', cta_pickup: 'أرسل طلب الاستلام', cta_dinein: 'أرسل الطلب',
      cta_tables: 'أرسل طلب الطاولة', cta_curbside: 'أرسل طلب السيارة',
      hint_pickup: 'الاستلام من المحل', hint_curbside: 'الاستلام في السيارة', hint_dinein: 'الطلب محليًا',
      hint_tables: 'الطلب من طاولتك', hint_delivery: 'التوصيل',
      pay_cash: 'كاش 💵', pay_card: 'شبكة 💳',
      waNewOrder: 'طلب جديد', waOrderType: 'نوع الطلب', waName: 'الاسم', waPhone: 'الجوال', waAddress: 'العنوان',
      waTable: 'رقم الطاولة', tableConfirmQ: 'أنت على طاولة {table}؟', tableConfirmYes: 'نعم، هذه طاولتي',
      tableNotMine: 'ليست طاولتي', tableNotMineNote: 'امسح رمز QR على طاولتك الصحيحة أو نادِ أحد الموظفين؛ لا يمكن تغيير رقم الطاولة من هنا',
      tableLocked: 'رقم الطاولة مثبت من رمز QR على الطاولة ولا يمكن تغييره',
      callWaiter: 'نادِ النادل', askBill: 'اطلب الحساب',
      waiterSent: 'وصل طلبك للمحل، النادل في طريقه إلى طاولة {table}',
      billSent: 'وصل طلبك للمحل، سيصلك حساب طاولة {table}',
      serviceWaWaiter: 'السلام عليكم، أحتاج النادل على طاولة {table}',
      serviceWaBill: 'السلام عليكم، أبغى الحساب على طاولة {table}',
      errTableConfirm: 'أكّد أنك على طاولة {table} قبل إرسال الطلب',
      errServiceKind: 'نوع طلب الخدمة غير صالح',
      waCar: 'السيارة', waPlate: 'لوحة', waPayment: 'الدفع', waSubtotal: 'المجموع',
      waDiscount: 'الخصم', waDelivery: 'التوصيل', waNote: 'ملاحظة',
      taxInvoice: 'فاتورة ضريبية مبسطة', orderReceipt: 'إيصال طلب', vatNumber: 'الرقم الضريبي',
      beforeVat: 'المجموع قبل الضريبة', vatAmount: 'ضريبة القيمة المضافة', totalInclVat: 'الإجمالي شامل الضريبة',
      invNo: 'رقم الفاتورة', invItem: 'الصنف', invQty: 'الكمية', invPrice: 'السعر', invLineTotal: 'المجموع',
      invIncluded: 'مضمّنة في الأسعار', invScan: 'امسح لعرض بيانات الفاتورة الأساسية', invThanks: 'شكرًا لطلبكم 🌷',
      invPreview: 'معاينة فاتورة حرارية', invShareText: 'فاتورة طلب #{no} من {shop}',
      qrVatNumber: 'الرقم الضريبي', qrInvoice: 'فاتورة', qrBeforeVat: 'قبل الضريبة', qrVat: 'الضريبة', qrTotal: 'الإجمالي',
      errClosed: 'المتجر مغلق الآن، لا يستقبل طلبات', errChooseType: 'اختر نوع الطلب', errCartEmpty: 'السلة فارغة',
      errName: 'اكتب الاسم', errPhone: 'اكتب رقم جوال صحيح', errAddress: 'اكتب عنوان التوصيل',
      errTable: 'رقم الطاولة غير صحيح', errBrand: 'اختر ماركة السيارة', errColor: 'اختر لون السيارة',
      errPayment: 'اختر طريقة الدفع', errQty: 'كمية غير صالحة', errMinOrder: 'الحد الأدنى لطلب التوصيل {amount}',
      errNoItem: 'صنف غير موجود', errUnavailable: '«{name}» غير متوفر حاليًا', errNoPrice: 'سعر «{name}» غير محدد',
      errBadSize: 'حجم غير صالح في «{name}»', errBadAddon: 'إضافة غير صالحة في «{name}»',
      errBadChoice: 'خيار غير صالح في «{name}»', errRequiredChoice: 'اختر «{group}» في «{name}»',
      errCoupon: 'الكود غير صحيح أو منتهي', errCouponMin: 'الكود يتطلب طلبًا بقيمة {amount} على الأقل',
      currency: ''
    },
    en: {
      menu: 'Menu', openNow: 'Open now', closedNow: 'Closed now', ourLocation: 'Location', whatsapp: 'WhatsApp',
      closedNotice: 'We are closed now. Browse the menu and order when we open.',
      searchMenu: 'Search the menu', searchPh: 'Search for an item…', clearSearch: 'Clear search', categories: 'Categories',
      available: 'Available: ', yourTableOrder: 'Your order is for', table: 'Table', viewCart: 'View cart',
      menuPreparing: 'Menu coming soon', menuPreparingSub: 'We are adding items shortly, please check back',
      notFound: 'No results for “{q}”', tryAnother: 'Try another word or browse the categories', showAll: 'Show full menu',
      other: 'Other', items: 'items', soldOut: 'Sold out', popular: 'Most ordered', newBadge: 'New ✨',
      askPrice: 'Ask for price', startsFrom: 'from', kcal: 'kcal', kcalFull: 'kcal',
      add: 'Add', increase: 'Increase', decrease: 'Decrease', qtyInCart: 'Quantity of {name} in cart',
      size: 'Size', required: 'Required', chooseOne: 'Choose one', addons: 'Add-ons', optional: 'Optional',
      prefs: 'Preferences', free: 'Free', freePlural: 'Free', itemNote: 'Item note', itemNotePh: 'e.g. less sugar',
      unavailableNow: 'Currently unavailable', addToCart: 'Add to cart', addedToCart: 'Added “{name}” to cart',
      closedToast: 'We are closed now; we will take your order when we open',
      askPriceWa: 'Hello, how much is “{name}”?', hello: 'Hello',
      cart: 'Cart', cartEmpty: 'Your cart is empty', cartEmptySub: 'Pick something you like from the menu', browseMenu: 'Browse menu',
      delete: 'Remove', orderType: 'Order type', noOrderType: 'No order type is enabled yet',
      paymentMethod: 'Payment method', onReceipt: 'On delivery', onHandover: 'On pickup',
      couponCode: 'Discount code', couponPh: 'Enter code', apply: 'Apply', remove: 'Remove', couponApplied: '{code} applied',
      writeCodeFirst: 'Enter the code first', couponOk: 'Discount code applied',
      orderNote: 'Order note', orderNotePh: 'Anything we should know',
      subtotal: 'Subtotal', discount: 'Discount', delivery: 'Delivery', vat: 'VAT', total: 'Total',
      pricesIncludeVat: 'Prices include VAT', minDelivery: 'Minimum delivery order',
      closedNoOrder: 'We are closed now; orders cannot be sent', sending: 'Sending your order…',
      tableNo: 'Table number', name: 'Name', namePh: 'Your name', phone: 'Mobile number',
      deliveryAddress: 'Delivery address', addressPh: 'District, street, house number, landmark', deliveryFee: 'Delivery fee',
      carBrand: 'Choose your car brand', brandSearchPh: 'Search brands: Toyota, Kia…', otherBrand: 'Other', otherBrandSub: 'Type it yourself', writeBrand: 'Type the brand',
      carModel: 'Car model', carModelPh: 'e.g. Camry 2024', brandNoMatch: 'No brand with that name — choose “Other” and type it',
      carColor: 'Car color', otherColor: '🎨 Other color', writeColor: 'Type the color', plate: 'Plate number', platePh: 'e.g. ABC 1234',
      example5: 'e.g. 5',
      doneTitle: 'Order received', doneSub: 'Total {total}. Send the order to the shop on WhatsApp with full details and invoice.',
      sendWa: 'Send order & invoice on WhatsApp', printInvoice: '🖨️ Print invoice', previewInvoice: '👁️ Preview invoice',
      downloadInvoice: '🧾 Download invoice', shareInvoice: '📤 Share invoice file (WhatsApp)',
      invoiceDownloadFail: 'Could not download the invoice', shareFail: 'Sharing failed; download the invoice and attach it manually',
      autoDownloaded: 'Your invoice was downloaded automatically; use the button above if you need it again.',
      pressDownload: 'Tap “Download invoice” to save your invoice.',
      arrivedAsk: '🚗 When you arrive, tap the button and we will bring your order out', arrived: 'I arrived 🚗',
      arrivedOk: '✓ They got your arrival notice; your order is on its way', tellWaToo: 'Tell them on WhatsApp too',
      arrivedToast: 'The shop was notified of your arrival', arrivedWa: 'I arrived 🚗 Order #{no}',
      newOrder: 'New order', loadFail: 'Could not load the menu', checkConn: 'Check your connection and try again', retry: 'Retry',
      adminPanel: 'Admin panel', designCredit: 'Design:', close: 'Close', confirm: 'Confirm', cancel: 'Cancel',
      previewBar: '👁️ Trial preview: try everything; saving and orders stay in your browser', reset: 'Reset',
      resetAsk: 'Clear preview data and return to the original menu?', wipe: 'Clear',
      type_delivery: 'Delivery', type_pickup: 'Pickup', type_dinein: 'Dine-in', type_tables: 'Table', type_curbside: 'Curbside',
      cta_delivery: 'Send delivery order', cta_pickup: 'Send pickup order', cta_dinein: 'Send order',
      cta_tables: 'Send table order', cta_curbside: 'Send curbside order',
      hint_pickup: 'Pickup from shop', hint_curbside: 'Curbside pickup', hint_dinein: 'Dine-in',
      hint_tables: 'Order from your table', hint_delivery: 'Delivery',
      pay_cash: 'Cash 💵', pay_card: 'Card 💳',
      waNewOrder: 'New order', waOrderType: 'Order type', waName: 'Name', waPhone: 'Mobile', waAddress: 'Address',
      waTable: 'Table number', tableConfirmQ: 'Are you at table {table}?', tableConfirmYes: 'Yes, this is my table',
      tableNotMine: 'Not my table', tableNotMineNote: 'Scan the QR code on your correct table or ask a staff member; the table number cannot be changed here',
      tableLocked: 'The table number is fixed by the table QR code and cannot be changed',
      callWaiter: 'Call waiter', askBill: 'Ask for the bill',
      waiterSent: 'Your request reached the shop; the waiter is on the way to table {table}',
      billSent: 'Your request reached the shop; the bill for table {table} is on its way',
      serviceWaWaiter: 'Hello, I need the waiter at table {table}',
      serviceWaBill: 'Hello, I would like the bill for table {table}',
      errTableConfirm: 'Confirm you are at table {table} before sending the order',
      errServiceKind: 'Invalid service request',
      waCar: 'Car', waPlate: 'Plate', waPayment: 'Payment', waSubtotal: 'Subtotal',
      waDiscount: 'Discount', waDelivery: 'Delivery', waNote: 'Note',
      taxInvoice: 'Simplified tax invoice', orderReceipt: 'Order receipt', vatNumber: 'VAT number',
      beforeVat: 'Total before VAT', vatAmount: 'VAT', totalInclVat: 'Total incl. VAT',
      invNo: 'Invoice no.', invItem: 'Item', invQty: 'Qty', invPrice: 'Price', invLineTotal: 'Total',
      invIncluded: 'included in prices', invScan: 'Scan to view basic invoice data', invThanks: 'Thank you for your order 🌷',
      invPreview: 'Thermal invoice preview', invShareText: 'Invoice for order #{no} from {shop}',
      qrVatNumber: 'VAT number', qrInvoice: 'Invoice', qrBeforeVat: 'Before VAT', qrVat: 'VAT', qrTotal: 'Total',
      errClosed: 'The shop is closed now and not taking orders', errChooseType: 'Choose an order type', errCartEmpty: 'Your cart is empty',
      errName: 'Enter your name', errPhone: 'Enter a valid mobile number', errAddress: 'Enter the delivery address',
      errTable: 'Invalid table number', errBrand: 'Choose your car brand', errColor: 'Choose your car color',
      errPayment: 'Choose a payment method', errQty: 'Invalid quantity', errMinOrder: 'Minimum delivery order is {amount}',
      errNoItem: 'Item not found', errUnavailable: '“{name}” is currently unavailable', errNoPrice: 'Price of “{name}” is not set',
      errBadSize: 'Invalid size for “{name}”', errBadAddon: 'Invalid add-on for “{name}”',
      errBadChoice: 'Invalid option for “{name}”', errRequiredChoice: 'Choose “{group}” for “{name}”',
      errCoupon: 'Invalid or expired code', errCouponMin: 'This code needs an order of at least {amount}',
      currency: 'SAR'
    },
    ur: {
      menu: 'مینیو', openNow: 'ابھی کھلا ہے', closedNow: 'ابھی بند ہے', ourLocation: 'مقام', whatsapp: 'واٹس ایپ',
      closedNotice: 'دکان ابھی بند ہے، مینیو دیکھیں اور کھلنے پر آرڈر کریں',
      searchMenu: 'مینیو میں تلاش کریں', searchPh: 'کوئی چیز تلاش کریں…', clearSearch: 'تلاش مٹائیں', categories: 'اقسام',
      available: 'دستیاب: ', yourTableOrder: 'آپ کا آرڈر', table: 'ٹیبل', viewCart: 'ٹوکری دیکھیں',
      menuPreparing: 'مینیو تیار ہو رہا ہے', menuPreparingSub: 'جلد چیزیں شامل کریں گے، تھوڑی دیر بعد دیکھیں',
      notFound: '«{q}» نہیں ملا', tryAnother: 'کوئی اور لفظ آزمائیں یا اقسام دیکھیں', showAll: 'پورا مینیو دیکھیں',
      other: 'دیگر', items: 'چیزیں', soldOut: 'ختم ہو گیا', popular: 'سب سے زیادہ مانگ', newBadge: 'نیا ✨',
      askPrice: 'قیمت پوچھیں', startsFrom: 'سے شروع', kcal: 'کیلوری', kcalFull: 'کیلوری',
      add: 'شامل کریں', increase: 'بڑھائیں', decrease: 'کم کریں', qtyInCart: 'ٹوکری میں {name} کی تعداد',
      size: 'سائز', required: 'ضروری', chooseOne: 'ایک منتخب کریں', addons: 'اضافی چیزیں', optional: 'اختیاری',
      prefs: 'پسند', free: 'مفت', freePlural: 'مفت', itemNote: 'چیز پر نوٹ', itemNotePh: 'مثلاً: چینی کم',
      unavailableNow: 'ابھی دستیاب نہیں', addToCart: 'ٹوکری میں شامل کریں', addedToCart: '«{name}» ٹوکری میں شامل ہو گیا',
      closedToast: 'دکان ابھی بند ہے، کھلنے پر آپ کا آرڈر لیں گے',
      askPriceWa: 'السلام علیکم، «{name}» کی قیمت کیا ہے؟', hello: 'السلام علیکم',
      cart: 'ٹوکری', cartEmpty: 'آپ کی ٹوکری خالی ہے', cartEmptySub: 'مینیو سے پسند کی چیز منتخب کریں', browseMenu: 'مینیو دیکھیں',
      delete: 'حذف کریں', orderType: 'آرڈر کی قسم', noOrderType: 'ابھی کوئی آرڈر قسم فعال نہیں',
      paymentMethod: 'ادائیگی کا طریقہ', onReceipt: 'وصولی پر', onHandover: 'حوالگی پر',
      couponCode: 'رعایتی کوڈ', couponPh: 'کوڈ لکھیں', apply: 'لگائیں', remove: 'ہٹائیں', couponApplied: '{code} لگ گیا',
      writeCodeFirst: 'پہلے کوڈ لکھیں', couponOk: 'رعایتی کوڈ لگ گیا',
      orderNote: 'آرڈر کا نوٹ', orderNotePh: 'کوئی تفصیل جو بتانا چاہیں',
      subtotal: 'کل', discount: 'رعایت', delivery: 'ڈیلیوری', vat: 'ویٹ ٹیکس', total: 'مجموعی',
      pricesIncludeVat: 'قیمتوں میں ٹیکس شامل ہے', minDelivery: 'ڈیلیوری کا کم از کم آرڈر',
      closedNoOrder: 'دکان ابھی بند ہے، آرڈر نہیں بھیجا جا سکتا', sending: 'آرڈر بھیجا جا رہا ہے…',
      tableNo: 'ٹیبل نمبر', name: 'نام', namePh: 'آپ کا نام', phone: 'موبائل نمبر',
      deliveryAddress: 'ڈیلیوری کا پتہ', addressPh: 'محلہ، گلی، مکان نمبر، نشانی', deliveryFee: 'ڈیلیوری فیس',
      carBrand: 'اپنی گاڑی کی کمپنی منتخب کریں', brandSearchPh: 'کمپنی تلاش کریں: Toyota، Kia…', otherBrand: 'دیگر', otherBrandSub: 'خود لکھیں', writeBrand: 'کمپنی کا نام لکھیں',
      carModel: 'گاڑی کا ماڈل', carModelPh: 'مثلاً: Camry 2024', brandNoMatch: 'اس نام کی کوئی کمپنی نہیں — «دیگر» منتخب کر کے خود لکھیں',
      carColor: 'گاڑی کا رنگ', otherColor: '🎨 اور رنگ', writeColor: 'رنگ لکھیں', plate: 'نمبر پلیٹ', platePh: 'مثلاً: ABC 1234',
      example5: 'مثلاً: 5',
      doneTitle: 'آپ کا آرڈر مل گیا', doneSub: 'مجموعی {total}۔ آرڈر مکمل تفصیل اور رسید کے ساتھ دکان کے واٹس ایپ پر بھیجیں۔',
      sendWa: 'آرڈر اور رسید واٹس ایپ پر بھیجیں', printInvoice: '🖨️ رسید چھاپیں', previewInvoice: '👁️ رسید دیکھیں',
      downloadInvoice: '🧾 رسید ڈاؤن لوڈ کریں', shareInvoice: '📤 رسید کی فائل بھیجیں (واٹس ایپ)',
      invoiceDownloadFail: 'رسید ڈاؤن لوڈ نہیں ہو سکی', shareFail: 'بھیجنا ناکام ہوا، رسید ڈاؤن لوڈ کر کے خود لگائیں',
      autoDownloaded: 'آپ کی رسید خود ڈاؤن لوڈ ہو گئی، دوبارہ چاہیے تو اوپر والا بٹن دبائیں۔',
      pressDownload: 'رسید محفوظ کرنے کے لیے «رسید ڈاؤن لوڈ کریں» دبائیں۔',
      arrivedAsk: '🚗 جب دکان پر پہنچیں تو بٹن دبائیں، ہم آرڈر باہر لے آئیں گے', arrived: 'پہنچ گیا 🚗',
      arrivedOk: '✓ انہیں آپ کے پہنچنے کی اطلاع مل گئی، آرڈر آ رہا ہے', tellWaToo: 'واٹس ایپ پر بھی بتائیں',
      arrivedToast: 'دکان کو آپ کے پہنچنے کی اطلاع مل گئی', arrivedWa: 'پہنچ گیا 🚗 آرڈر نمبر #{no}',
      newOrder: 'نیا آرڈر', loadFail: 'مینیو لوڈ نہیں ہو سکا', checkConn: 'انٹرنیٹ دیکھ کر دوبارہ کوشش کریں', retry: 'دوبارہ کوشش',
      adminPanel: 'کنٹرول پینل', designCredit: 'ڈیزائن:', close: 'بند کریں', confirm: 'تصدیق', cancel: 'منسوخ',
      previewBar: '👁️ آزمائشی معائنہ: سب آزمائیں، محفوظ اور آرڈر صرف آپ کے براؤزر میں ہیں', reset: 'ری سیٹ',
      resetAsk: 'آزمائشی ڈیٹا مٹا کر اصل مینیو پر واپس جائیں؟', wipe: 'مٹائیں',
      type_delivery: 'ڈیلیوری', type_pickup: 'دکان سے وصولی', type_dinein: 'اندر بیٹھ کر', type_tables: 'ٹیبل', type_curbside: 'گاڑی میں وصولی',
      cta_delivery: 'ڈیلیوری آرڈر بھیجیں', cta_pickup: 'وصولی کا آرڈر بھیجیں', cta_dinein: 'آرڈر بھیجیں',
      cta_tables: 'ٹیبل آرڈر بھیجیں', cta_curbside: 'گاڑی کا آرڈر بھیجیں',
      hint_pickup: 'دکان سے وصولی', hint_curbside: 'گاڑی میں وصولی', hint_dinein: 'اندر بیٹھ کر آرڈر',
      hint_tables: 'اپنی ٹیبل سے آرڈر', hint_delivery: 'ڈیلیوری',
      pay_cash: 'نقد 💵', pay_card: 'کارڈ 💳',
      waNewOrder: 'نیا آرڈر', waOrderType: 'آرڈر کی قسم', waName: 'نام', waPhone: 'موبائل', waAddress: 'پتہ',
      waTable: 'ٹیبل نمبر', tableConfirmQ: 'کیا آپ ٹیبل {table} پر ہیں؟', tableConfirmYes: 'ہاں، یہ میری ٹیبل ہے',
      tableNotMine: 'یہ میری ٹیبل نہیں', tableNotMineNote: 'اپنی درست ٹیبل کا QR کوڈ اسکین کریں یا عملے کو بلائیں؛ ٹیبل نمبر یہاں سے نہیں بدلا جا سکتا',
      tableLocked: 'ٹیبل نمبر ٹیبل کے QR کوڈ سے مقرر ہے اور بدلا نہیں جا سکتا',
      callWaiter: 'ویٹر کو بلائیں', askBill: 'بل مانگیں',
      waiterSent: 'آپ کی درخواست دکان تک پہنچ گئی، ویٹر ٹیبل {table} کی طرف آ رہا ہے',
      billSent: 'آپ کی درخواست دکان تک پہنچ گئی، ٹیبل {table} کا بل آ رہا ہے',
      serviceWaWaiter: 'السلام علیکم، مجھے ٹیبل {table} پر ویٹر چاہیے',
      serviceWaBill: 'السلام علیکم، مجھے ٹیبل {table} کا بل چاہیے',
      errTableConfirm: 'آرڈر بھیجنے سے پہلے تصدیق کریں کہ آپ ٹیبل {table} پر ہیں',
      errServiceKind: 'خدمت کی درخواست درست نہیں',
      waCar: 'گاڑی', waPlate: 'پلیٹ', waPayment: 'ادائیگی', waSubtotal: 'کل',
      waDiscount: 'رعایت', waDelivery: 'ڈیلیوری', waNote: 'نوٹ',
      taxInvoice: 'سادہ ٹیکس رسید', orderReceipt: 'آرڈر رسید', vatNumber: 'ٹیکس نمبر',
      beforeVat: 'ٹیکس سے پہلے کل', vatAmount: 'ویٹ ٹیکس', totalInclVat: 'ٹیکس سمیت مجموعی',
      invNo: 'رسید نمبر', invItem: 'چیز', invQty: 'تعداد', invPrice: 'قیمت', invLineTotal: 'کل',
      invIncluded: 'قیمتوں میں شامل', invScan: 'رسید کی بنیادی معلومات کے لیے اسکین کریں', invThanks: 'آرڈر کا شکریہ 🌷',
      invPreview: 'تھرمل رسید کا معائنہ', invShareText: '{shop} سے آرڈر #{no} کی رسید',
      qrVatNumber: 'ٹیکس نمبر', qrInvoice: 'رسید', qrBeforeVat: 'ٹیکس سے پہلے', qrVat: 'ٹیکس', qrTotal: 'مجموعی',
      errClosed: 'دکان ابھی بند ہے، آرڈر نہیں لے رہی', errChooseType: 'آرڈر کی قسم منتخب کریں', errCartEmpty: 'ٹوکری خالی ہے',
      errName: 'نام لکھیں', errPhone: 'درست موبائل نمبر لکھیں', errAddress: 'ڈیلیوری کا پتہ لکھیں',
      errTable: 'ٹیبل نمبر درست نہیں', errBrand: 'گاڑی کی کمپنی منتخب کریں', errColor: 'گاڑی کا رنگ منتخب کریں',
      errPayment: 'ادائیگی کا طریقہ منتخب کریں', errQty: 'تعداد درست نہیں', errMinOrder: 'ڈیلیوری کا کم از کم آرڈر {amount} ہے',
      errNoItem: 'چیز موجود نہیں', errUnavailable: '«{name}» ابھی دستیاب نہیں', errNoPrice: '«{name}» کی قیمت مقرر نہیں',
      errBadSize: '«{name}» کا سائز درست نہیں', errBadAddon: '«{name}» کی اضافی چیز درست نہیں',
      errBadChoice: '«{name}» کا انتخاب درست نہیں', errRequiredChoice: '«{name}» میں «{group}» منتخب کریں',
      errCoupon: 'کوڈ غلط یا ختم ہو چکا ہے', errCouponMin: 'اس کوڈ کے لیے کم از کم {amount} کا آرڈر چاہیے',
      currency: 'ریال'
    }
  };
  function langOf(v) { return LANGS.indexOf(v) > -1 ? v : 'ar'; }
  /* لغة مفعّلة من المحل؟ العربية دائمًا، والإنجليزية/الأردية ما لم يطفئها المحل */
  function langEnabled(store, lang) {
    lang = langOf(lang);
    if (lang === 'ar') return true;
    const l = (store && store.languages) || {};
    return l[lang] !== false;
  }
  function t(lang, key, vars) {
    let s = (I18N[langOf(lang)] || {})[key];
    if (s == null) s = I18N.ar[key];
    if (s == null) s = key;
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  /* اسم/وصف مترجم اختياري: nameEn/nameUr وdescEn/descUr، والغياب يبقي العربية */
  function loc(obj, field, lang) {
    if (!obj) return '';
    lang = langOf(lang);
    if (lang !== 'ar') {
      const v = obj[field + (lang === 'en' ? 'En' : 'Ur')];
      if (v && String(v).trim()) return String(v);
    }
    return obj[field] || '';
  }
  function currencyOf(store, lang) {
    lang = langOf(lang);
    if (lang === 'ar') return (store && store.currency) || 'ر.س';
    return (store && store['currency' + (lang === 'en' ? 'En' : 'Ur')]) || I18N[lang].currency;
  }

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

  /* ───────── طاولات QR: store.tables = {count, names[]} متوافق رجعيًا مع {count} وحده.
     الرقم هو الهوية في الرابط (?table=N) والطلب، والاسم اختياري للعرض فقط. ───────── */
  function tablesConfig(store) {
    const tb = (store && store.tables) || {};
    let count = Math.min(200, Math.max(0, Math.floor(Number(tb.count)) || 0));
    const names = (Array.isArray(tb.names) ? tb.names.slice(0, 200) : []).map((x) => clip(x, 30));
    while (names.length && !names[names.length - 1]) names.pop();
    if (names.length > count) count = names.length;
    return { count, names };
  }
  function tableName(store, no) { return tablesConfig(store).names[Math.floor(Number(no)) - 1] || ''; }
  /* عرض الطاولة للزبون/المحل: «3» أو «3 — الواجهة» */
  function tableDisplay(store, no) { const n = tableName(store, no); return n ? String(no) + ' — ' + n : String(no); }
  function tableList(store) {
    const cfg = tablesConfig(store);
    return Array.from({ length: cfg.count }, (_, i) => ({ no: i + 1, name: cfg.names[i] || '', display: cfg.names[i] ? (i + 1) + ' — ' + cfg.names[i] : String(i + 1) }));
  }
  function validTableNo(store, no) {
    const n = Math.floor(Number(no));
    if (!(n >= 1)) return false;
    const cfg = tablesConfig(store);
    /* توافق رجعي: طاولات مفعّلة بلا عدد مضبوط تقبل حتى 999 كما قبل؛ العدد المضبوط حدّ صارم */
    return cfg.count ? n <= cfg.count : n <= 999;
  }
  function tableUrl(siteUrl, no) {
    const base = String(siteUrl || '');
    return base + (base.includes('?') ? '&' : '?') + 'table=' + encodeURIComponent(Math.floor(Number(no)));
  }

  /* ───────── بوابة وضع المعاينة: معاينة فقط عند فتح ملف، أو نطاق GitHub Pages للمعاينات،
     أو علم صريح ?preview=1. على أي نطاق آخر (Netlify الحي مثلًا) فشل /api خطأ ظاهر،
     لا سقوط صامت لمحاكاة المتصفح. ───────── */
  function previewAllowed(loc) {
    if (!loc) return false;
    if (loc.protocol === 'file:') return true;
    if (loc.hostname === 'stoooof1.github.io') return true;
    try { return new URLSearchParams(loc.search || '').get('preview') === '1'; } catch (e) { return false; }
  }

  /* طلب خدمة من الطاولة: نادل أو حساب. يتحقق منه الخادم والمحاكاة بالمنطق نفسه. */
  function validateService(store, raw) {
    const o = raw || {};
    const lang = langEnabled(store, o.lang) ? langOf(o.lang) : 'ar';
    const errors = [];
    const kind = String(o.kind || '');
    if (kind !== 'waiter' && kind !== 'bill') errors.push(t(lang, 'errServiceKind'));
    const types = enabledTypes(store);
    if (types.indexOf('tables') === -1) errors.push(t(lang, 'errChooseType'));
    const no = Math.floor(Number(o.table));
    if (!validTableNo(store, no)) errors.push(t(lang, 'errTable'));
    const clean = { kind, table: validTableNo(store, no) ? no : null, tableLabel: tableName(store, no), lang };
    return { ok: errors.length === 0, errors: Array.from(new Set(errors)), clean };
  }
  function serviceWhatsappText(store, req) {
    const lang = langEnabled(store, req && req.lang) ? langOf(req.lang) : 'ar';
    const disp = req.tableLabel ? String(req.table) + ' — ' + req.tableLabel : tableDisplay(store, req.table);
    return '🍽️ *' + loc(store, 'name', lang) + '*\n' + t(lang, req.kind === 'bill' ? 'serviceWaBill' : 'serviceWaWaiter', { table: disp });
  }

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
      out.push({ name: g.name, nameEn: g.nameEn || '', nameUr: g.nameUr || '', required: !!g.required,
        choices: (g.choices || []).map((c) => typeof c === 'string' ? { name: c, price: 0 } : { name: c.name, nameEn: c.nameEn || '', nameUr: c.nameUr || '', price: num(c.price) || 0 }).filter((c) => c.name) });
    }
    for (const g of (p && p.options) || []) {
      if (!g || !g.name || seen[g.name]) continue; seen[g.name] = 1;
      out.push({ name: g.name, nameEn: g.nameEn || '', nameUr: g.nameUr || '', required: false,
        choices: (g.choices || []).map((c) => typeof c === 'string' ? { name: c, price: 0 } : { name: c.name, nameEn: c.nameEn || '', nameUr: c.nameUr || '', price: num(c.price) || 0 }).filter((c) => c.name) });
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
  function unitPrice(p, item, lang) {
    lang = langOf(lang);
    const nm = p ? loc(p, 'name', lang) : '';
    if (!p) return { ok: false, err: t(lang, 'errNoItem') };
    if (p.available === false) return { ok: false, err: t(lang, 'errUnavailable', { name: nm }) };
    if (p.needsReview || minPrice(p) === null) return { ok: false, err: t(lang, 'errNoPrice', { name: nm }) };
    let unit, size = '', sizeEn = '', sizeUr = '';
    if (Array.isArray(p.sizes) && p.sizes.length) {
      const s = item.size ? p.sizes.find((x) => x.name === item.size) : p.sizes[0];
      if (!s || num(s.price) === null) return { ok: false, err: t(lang, 'errBadSize', { name: nm }) };
      unit = num(s.price); size = s.name; sizeEn = s.nameEn || ''; sizeUr = s.nameUr || '';
    } else {
      unit = num(p.price);
    }
    const addons = [];
    const wanted = Array.isArray(item.addons) ? item.addons : [];
    const seen = {};
    for (const name of wanted) {
      if (seen[name]) continue; seen[name] = 1;
      const a = (p.addons || []).find((x) => x.name === name);
      if (!a) return { ok: false, err: t(lang, 'errBadAddon', { name: nm }) };
      const ap = num(a.price) || 0;
      addons.push({ name: a.name, nameEn: a.nameEn || '', nameUr: a.nameUr || '', price: ap });
      unit += ap;
    }
    const options = {}; const optionsList = [];
    for (const g of choiceGroups(p)) {
      const chosen = item.options && item.options[g.name];
      const names = g.choices.map((c) => c.name);
      if (chosen && names.indexOf(chosen) === -1) return { ok: false, err: t(lang, 'errBadChoice', { name: nm }) };
      if (g.required && !chosen) return { ok: false, err: t(lang, 'errRequiredChoice', { group: loc(g, 'name', lang), name: nm }) };
      const pick = g.choices.find((c) => c.name === (chosen || names[0]));
      if (pick) { options[g.name] = pick.name; optionsList.push({ name: g.name, nameEn: g.nameEn || '', nameUr: g.nameUr || '', value: pick.name, valueEn: pick.nameEn || '', valueUr: pick.nameUr || '' }); unit += num(pick.price) || 0; }
    }
    return { ok: true, unit: r2(unit), size, sizeEn, sizeUr, addons, options, optionsList };
  }

  function checkCoupon(coupons, code, subtotal, lang) {
    code = clip(code, 30).toUpperCase();
    if (!code) return { ok: false, err: '' };
    const c = (coupons || []).find((x) => String(x.code || '').toUpperCase() === code);
    if (!c || c.active === false) return { ok: false, err: t(lang, 'errCoupon') };
    if (num(c.minOrder) && subtotal < num(c.minOrder)) return { ok: false, err: t(lang, 'errCouponMin', { amount: fmt(c.minOrder) }) };
    let d = c.type === 'fixed' ? num(c.value) || 0 : r2(subtotal * (num(c.value) || 0) / 100);
    if (num(c.maxDiscount) && d > num(c.maxDiscount)) d = num(c.maxDiscount);
    d = Math.min(r2(d), subtotal);
    return { ok: true, discount: d, coupon: { code: String(c.code).toUpperCase(), type: c.type, value: num(c.value) } };
  }

  /* يحسب الطلب كاملًا من المنيو. couponInfo اختياري (للمتصفح الذي لا يملك قائمة الأكواد). */
  function priceOrder(menu, order, couponInfo) {
    const store = menu.store || {};
    const lang = langEnabled(store, order && order.lang) ? langOf(order && order.lang) : 'ar';
    const errors = [];
    const lines = [];
    let subtotal = 0;
    const items = Array.isArray(order.items) ? order.items.slice(0, 60) : [];
    for (const it of items) {
      const p = (menu.products || []).find((x) => x.id === it.productId);
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 99)) { errors.push(t(lang, 'errQty')); continue; }
      const u = unitPrice(p, it, lang);
      if (!u.ok) { errors.push(u.err); continue; }
      const total = r2(u.unit * qty);
      subtotal = r2(subtotal + total);
      lines.push({ productId: p.id, name: p.name, nameEn: p.nameEn || '', nameUr: p.nameUr || '', emoji: p.emoji || '',
        size: u.size, sizeEn: u.sizeEn, sizeUr: u.sizeUr, addons: u.addons, options: u.options, optionsList: u.optionsList,
        qty, unit: u.unit, total, note: clip(it.note, 120) });
    }
    let discount = 0, coupon = null, couponError = '';
    if (order.coupon) {
      let c;
      if (couponInfo) c = checkCoupon([Object.assign({ active: true }, couponInfo)], order.coupon, subtotal, lang);
      else c = checkCoupon(store.coupons, order.coupon, subtotal, lang);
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

  /* سيارة الاستلام: {brand, model?, color, plate?} — الموديل اختياري، والطلبات القديمة
     بلا model تعمل كما هي. «شفروليه» تهجئة قديمة محفوظة تُقبل وتُطبَّع إلى «شيفروليه». */
  const OLD_CAR_BRANDS = { 'شفروليه': 'شيفروليه' };
  function normalizeCarBrand(b) { const v = clip(b, 30); return OLD_CAR_BRANDS[v] || v; }
  function sanitizeCar(car) {
    const c = (car && typeof car === 'object') ? car : {};
    return { brand: normalizeCarBrand(c.brand), model: clip(c.model, 30), color: clip(c.color, 30), plate: clip(c.plate, 12) };
  }
  /* سطر السيارة الموحد لواتساب والفاتورة: ماركة • موديل • لون • لوحة، والغائب يُحذف */
  function carLabel(car, lang) {
    if (!car) return '';
    const c = sanitizeCar(car);
    return [c.brand, c.model, c.color, c.plate ? t(lang, 'waPlate') + ' ' + c.plate : ''].filter(Boolean).join(' • ');
  }

  /* تحقق كامل من الطلب: البيانات المطلوبة لكل نوع + إعادة الحساب. يعيد {ok, errors, clean, priced} */
  function validateOrder(menu, raw, opts) {
    opts = opts || {};
    const store = menu.store || {};
    const errors = [];
    const o = raw || {};
    const lang = langEnabled(store, o.lang) ? langOf(o.lang) : 'ar';
    if (store.isOpen === false) errors.push(t(lang, 'errClosed'));
    const types = enabledTypes(store);
    const type = String(o.type || '');
    if (types.indexOf(type) === -1) errors.push(t(lang, 'errChooseType'));
    const c = o.customer || {};
    const clean = {
      type, lang,
      customer: { name: clip(c.name, 40), phone: normPhone(c.phone), address: clip(c.address, 200) },
      table: null, tableLabel: '', car: null, payment: null,
      note: clip(o.note, 200),
      coupon: clip(o.coupon, 30).toUpperCase(),
      items: Array.isArray(o.items) ? o.items.slice(0, 60).map((it) => ({
        productId: clip(it.productId, 40), size: clip(it.size, 40),
        addons: Array.isArray(it.addons) ? it.addons.slice(0, 20).map((a) => clip(a, 60)) : [],
        options: it.options && typeof it.options === 'object' ? Object.keys(it.options).slice(0, 10).reduce((m, k) => { m[clip(k, 40)] = clip(it.options[k], 40); return m; }, {}) : {},
        qty: Math.floor(Number(it.qty)) || 0, note: clip(it.note, 120)
      })) : []
    };
    if (!clean.items.length) errors.push(t(lang, 'errCartEmpty'));
    const needName = type !== 'tables';
    const needPhone = type === 'delivery' || type === 'pickup' || type === 'curbside';
    if (needName && clean.customer.name.length < 2) errors.push(t(lang, 'errName'));
    if (needPhone && clean.customer.phone.replace(/\D/g, '').length < 9) errors.push(t(lang, 'errPhone'));
    if (type === 'delivery' && clean.customer.address.length < 5) errors.push(t(lang, 'errAddress'));
    if (type === 'tables') {
      const tn = Math.floor(Number(o.table));
      if (!validTableNo(store, tn)) errors.push(t(lang, 'errTable'));
      else { clean.table = tn; clean.tableLabel = tableName(store, tn); }
    }
    if (type === 'curbside') {
      clean.car = sanitizeCar(o.car);
      if (!clean.car.brand) errors.push(t(lang, 'errBrand'));
      if (!clean.car.color) errors.push(t(lang, 'errColor'));
    }
    if (ASK_PAYMENT[type]) {
      const pays = enabledPayments(store);
      if (pays.length) {
        if (pays.indexOf(o.payment) === -1) errors.push(t(lang, 'errPayment')); else clean.payment = o.payment;
      }
    }
    const priced = priceOrder(menu, clean, opts.couponInfo);
    priced.errors.forEach((e) => errors.push(e));
    if (clean.coupon && priced.couponError) errors.push(priced.couponError);
    if (type === 'delivery' && num(store.minOrder) && priced.subtotal < num(store.minOrder)) {
      errors.push(t(lang, 'errMinOrder', { amount: fmt(store.minOrder) + ' ' + currencyOf(store, lang) }));
    }
    return { ok: errors.length === 0, errors: Array.from(new Set(errors)), clean, priced };
  }

  function whatsappText(store, order, priced, meta) {
    const lang = langEnabled(store, (meta && meta.lang) || order.lang) ? langOf((meta && meta.lang) || order.lang) : 'ar';
    const cur = currencyOf(store, lang);
    const T = ORDER_TYPES[order.type] || { label: order.type, icon: '' };
    const typeLabel = ORDER_TYPES[order.type] ? t(lang, 'type_' + order.type) : order.type;
    const L = [];
    const bar = '━━━━━━━━━━━━';
    L.push('🧾 *' + t(lang, 'waNewOrder') + (meta && meta.no ? ' #' + meta.no : '') + '*');
    L.push('🏪 ' + loc(store, 'name', lang));
    L.push(bar);
    L.push(T.icon + ' ' + t(lang, 'waOrderType') + ': *' + typeLabel + '*');
    if (order.customer && order.customer.name) L.push('👤 ' + t(lang, 'waName') + ': ' + order.customer.name);
    if (order.customer && order.customer.phone) L.push('📞 ' + t(lang, 'waPhone') + ': ' + order.customer.phone);
    if (order.type === 'delivery') L.push('🏠 ' + t(lang, 'waAddress') + ': ' + order.customer.address);
    if (order.type === 'tables') L.push('🍽️ ' + t(lang, 'waTable') + ': *' + order.table + (order.tableLabel ? ' — ' + order.tableLabel : '') + '*');
    if (order.car) L.push('🚗 ' + t(lang, 'waCar') + ': *' + carLabel(order.car, lang) + '*');
    if (order.payment) L.push('💳 ' + t(lang, 'waPayment') + ': ' + (PAYMENT[order.payment] ? t(lang, 'pay_' + order.payment) : order.payment));
    L.push(bar);
    for (const l of priced.lines) {
      const size = loc(l, 'size', lang);
      L.push('▫️ ' + l.qty + '× *' + loc(l, 'name', lang) + '*' + (size ? ' (' + size + ')' : '') + ' — ' + fmt(l.total) + ' ' + cur);
      const opts = (l.optionsList && l.optionsList.length)
        ? l.optionsList.map((o) => loc({ name: o.value, nameEn: o.valueEn, nameUr: o.valueUr }, 'name', lang))
        : Object.keys(l.options || {}).map((k) => l.options[k]);
      if (opts.length) L.push('     ' + opts.join(lang === 'en' ? ', ' : '، '));
      if (l.addons.length) L.push('     ➕ ' + l.addons.map((a) => loc(a, 'name', lang)).join(lang === 'en' ? ', ' : '، '));
      if (l.note) L.push('     ✏️ ' + l.note);
    }
    L.push(bar);
    L.push(t(lang, 'waSubtotal') + ': ' + fmt(priced.subtotal) + ' ' + cur);
    if (priced.discount) L.push(t(lang, 'waDiscount') + (priced.coupon ? ' (' + priced.coupon.code + ')' : '') + ': −' + fmt(priced.discount) + ' ' + cur);
    if (priced.deliveryFee) L.push(t(lang, 'waDelivery') + ': ' + fmt(priced.deliveryFee) + ' ' + cur);
    const rate = priced.vatRate != null ? priced.vatRate : vatRate(store);
    const vatAmount = priced.vatAmount != null ? priced.vatAmount : (priced.vat || priced.vatInside || 0);
    L.push(bar);
    L.push('🧾 *' + (store.vatNumber ? t(lang, 'taxInvoice') : t(lang, 'orderReceipt')) + (meta && meta.no ? ' #' + meta.no : '') + '*');
    if (store.vatNumber) L.push(t(lang, 'vatNumber') + ': ' + String(store.vatNumber).replace(/\D/g, ''));
    L.push(t(lang, 'beforeVat') + ': ' + fmt(priced.beforeVat != null ? priced.beforeVat : r2(priced.total - vatAmount)) + ' ' + cur);
    L.push(t(lang, 'vatAmount') + ' ' + rate + '%: ' + fmt(vatAmount) + ' ' + cur);
    L.push('💰 *' + t(lang, 'totalInclVat') + ': ' + fmt(priced.total) + ' ' + cur + '*');
    if (order.note) L.push('📝 ' + t(lang, 'waNote') + ': ' + order.note);
    return L.join('\n');
  }

  const api = { VAT_RATE, vatRate, pricesIncludeVat, ORDER_TYPES, TYPE_ORDER, PAYMENT, ASK_PAYMENT, r2, clip, num, fmt, minPrice, isOrderable,
    enabledTypes, enabledPayments, normalizeCarBrand, sanitizeCar, carLabel, tablesConfig, tableName, tableDisplay, tableList, validTableNo, tableUrl, previewAllowed, validateService, serviceWhatsappText, unitPrice, checkCoupon, priceOrder, validateOrder, whatsappText, normPhone, choiceGroups, badgesOf,
    LANGS, LANG_NAMES, I18N, langOf, langEnabled, t, loc, currencyOf };
  G.ZQPricing = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
