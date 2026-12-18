#!/usr/bin/env python3
"""مكتبة الصور الجاهزة للمنيوهات (shared/library).

الأوامر:
  ingest <folder> [--sheet out.png]   يدخل الصور المولّدة (اسم الملف رقم الصنف مثل 07.png أو معرّفه مثل liver.png):
                                      قص مربع من الوسط، 800px، WebP، ثم يعلّم الصنف جاهزًا في catalog.json
  apply <slug ...|--all> [--dry] [--force]
                                      يربط منتجات المنيوهات البسيطة التي بلا صورة بصورة المكتبة المطابقة
                                      (--force يستبدل أيضًا صور المكتبة القديمة والرسوم المولّدة، ولا يلمس صور المحل menu-crop/user أبدًا)
  export <menu.json> <images_dir>     للمنيو المركّبة: ينسخ الصور المطابقة إلى images/lib-<id>.webp ويربطها
  split <grid.jpg> <out_dir> --grid 5x2 --codes 10,58,59,...
                                      يقطّع صورة شبكة (عدة أصناف) إلى صور منفصلة باسم رموزها، ثم: ingest <out_dir>
                                      الرموز بترتيب القراءة: الصف الأول من اليسار لليمين، ثم الذي يليه؛ والخانة الفارغة -
  match <اسم الصنف>                    يجرب المطابقة لاسم واحد
  stats                               التغطية في كل المنيوهات + الأصناف المتكررة التي ليست في المكتبة بعد

يُشغَّل من أي مكان؛ المسارات نسبةً لجذر مستودع menus.
"""
import json, re, sys, glob, os, collections, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(ROOT, 'shared', 'library')
CAT = os.path.join(LIB, 'catalog.json')


def norm(s):
    s = re.sub('[أإآ]', 'ا', s or '')
    return s.replace('ة', 'ه').replace('ى', 'ي').replace('ـ', '').strip()


def load():
    cat = json.load(open(CAT, encoding='utf-8'))
    for it in cat['items']:
        it['_m'] = re.compile(norm(it['match']))
        it['_x'] = re.compile(norm(it['exclude'])) if it.get('exclude') else None
    return cat


def save(cat):
    out = dict(cat)
    out['items'] = [{k: v for k, v in it.items() if not k.startswith('_')} for it in cat['items']]
    with open(CAT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


def match(cat, name):
    # الصنف الذي يظهر أولًا في الاسم يفوز («فراولة مع مانجو» = فراولة)، وعند التساوي ترتيب الكتالوج (الأدق أولًا)
    n = norm(name); best = None
    for k, it in enumerate(cat['items']):
        r = it['_m'].search(n)
        if r and not (it['_x'] and it['_x'].search(n)) and (best is None or (r.start(), k) < best[0]):
            best = ((r.start(), k), it)
    return best[1] if best else None


def ingest(folder, sheet=None):
    from PIL import Image
    cat = load()
    by_n = {it['n']: it for it in cat['items']}
    by_id = {it['id']: it for it in cat['items']}
    done, skipped = [], []
    for f in sorted(os.listdir(folder)):
        stem, ext = os.path.splitext(f)
        if ext.lower() not in ('.png', '.jpg', '.jpeg', '.webp'):
            continue
        key = re.sub(r'^#', '', stem.strip().lower())
        num = re.match(r'^(\d+)', key)
        it = by_id.get(key) or (by_n.get(int(num.group(1))) if num else None)
        if not it:
            skipped.append(f); continue
        im = Image.open(os.path.join(folder, f)).convert('RGB')
        w, h = im.size; s = min(w, h)
        im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
        # إخفاء رمز الكتالوج (#NN) في الزاوية اليمنى السفلى: نرمّم بكسلات النص وحدها (inpaint) فلا يظهر أثر ولا يُقص الطبق
        import numpy as np, cv2
        a = np.asarray(im).copy(); n = a.shape[0]
        y0, x0 = int(n * 0.86), int(n * 0.78)
        g = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(int)
        corner = g[y0:, x0:]
        mask = np.zeros(g.shape, np.uint8)
        mask[y0:, x0:] = (np.abs(corner - np.median(corner)) > 35).astype(np.uint8) * 255
        # نُبقي الأشكال الصغيرة بحجم الحروف فقط، ونستثني ما يلامس حدّ الزاوية العلوي أو الأيسر (طرف طبق أو ظله)
        cnt, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(mask, np.ones((3, 7), np.uint8)))
        keep = np.zeros_like(mask)
        for k in range(1, cnt):
            x, y, w, h, _ = st[k]
            if h < n * 0.07 and w < n * 0.2 and y > y0 and x > x0:
                keep[(lab == k) & (mask > 0)] = 255
        mask = keep
        if mask.any():
            mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
            a = cv2.inpaint(a, mask, 5, cv2.INPAINT_TELEA)
        im = Image.fromarray(a)
        size = min(cat['size'], im.size[0])  # لا تكبير صناعي
        im = im.resize((size, size), Image.LANCZOS)
        im.save(os.path.join(LIB, it['id'] + '.webp'), 'WEBP', quality=82, method=6)
        it['ready'] = True
        done.append(it)
    save(cat)
    print(f"أُدخلت {len(done)} صورة: " + '، '.join(f"#{i['n']} {i['name']}" for i in done))
    if skipped:
        print('لم تُعرف (سمّها برقم الصنف أو معرّفه):', ', '.join(skipped))
    if sheet and done:
        contact_sheet(done, sheet)


def contact_sheet(items, out, cell=220, cols=6):
    from PIL import Image, ImageDraw
    rows = (len(items) + cols - 1) // cols
    sh = Image.new('RGB', (cols * cell, rows * (cell + 24)), 'white')
    d = ImageDraw.Draw(sh)
    for k, it in enumerate(items):
        im = Image.open(os.path.join(LIB, it['id'] + '.webp')).resize((cell, cell))
        x, y = (k % cols) * cell, (k // cols) * (cell + 24)
        sh.paste(im, (x, y)); d.text((x + 6, y + cell + 4), f"#{it['n']} {it['id']}", fill='black')
    sh.save(out); print('لوحة الفحص:', out)


def _lines(profile, n, total):
    """حدود الخانات: خطوط رفيعة (إطارات) إن وُجدت، وإلا شبكة متساوية من فراغات الخلفية."""
    idx = [i for i, v in enumerate(profile) if v > 0.4]
    runs, cur = [], []
    for i in idx:
        if cur and i != cur[-1] + 1:
            runs.append(cur); cur = []
        cur.append(i)
    if cur: runs.append(cur)
    thin = [(r[0], r[-1]) for r in runs if len(r) <= 5]
    if len(thin) > 2 * n:  # حواف داخل الطعام قد تشبه الخط: نأخذ أقوى الخطوط فقط
        thin = sorted(sorted(thin, key=lambda r: -max(profile[r[0]:r[1] + 1]))[:2 * n])
    if len(thin) == 2 * n:
        return [(thin[2 * k][1] + 1, thin[2 * k + 1][0]) for k in range(n)]
    return [(round(k * total / n), round((k + 1) * total / n)) for k in range(n)]


def split(img, out, grid, codes):
    from PIL import Image
    import numpy as np
    cols, rows = map(int, grid.lower().split('x'))
    if len(codes) != cols * rows:
        sys.exit(f'عدد الرموز {len(codes)} لا يساوي عدد الخانات {cols * rows}')
    im = Image.open(img).convert('RGB')
    g = np.asarray(im.convert('L')).astype(int)
    # الإطار خط رفيع أغمق من جاريه على بعد 4 بكسل من الجهتين؛ الطعام لا يعطي هذا النمط على طول الخانة
    def thin(a, axis):
        a = np.moveaxis(a, axis, 1)
        c = a[:, 4:-4]
        hit = (c < a[:, :-8] - 6) & (c < a[:, 8:] - 6)
        return hit, lambda s: np.pad(s, (4, 4))
    hx, px = thin(g, 1)   # لكل عمود
    hy, py = thin(g, 0)   # لكل صف
    ys = _lines(py(hy.mean(0)), rows, im.size[1])
    xs = _lines(px(hx[ys[0][0]:ys[-1][1]].mean(0)), cols, im.size[0])
    ys = _lines(py(hy[xs[0][0]:xs[-1][1]].mean(0)), rows, im.size[1])
    os.makedirs(out, exist_ok=True)
    for r in range(rows):
        for c in range(cols):
            (x0, x1), (y0, y1) = xs[c], ys[r]
            pad = round(min(x1 - x0, y1 - y0) * 0.015)  # تجاوز الإطار
            cell = im.crop((x0 + pad, y0 + pad, x1 - pad, y1 - pad))
            code = codes[r * cols + c]
            if code in ('-', '0', ''):
                continue  # خانة فارغة
            cell.save(os.path.join(out, f'{int(code):02d}.png'))
            print(f'#{int(code):02d}: {cell.size[0]}×{cell.size[1]}')


def stores(args):
    if '--all' in args or not [a for a in args if not a.startswith('--')]:
        return sorted(p.split(os.sep)[-2] for p in glob.glob(os.path.join(ROOT, '*', 'menu.json')))
    return [a for a in args if not a.startswith('--')]


def link(cat, m, prefix, force=False):
    """يربط المنتجات بلا صورة. يعيد (ربط, مطابق_غير_جاهز, غير_مطابق)."""
    linked, waiting, none = [], [], []
    for p in m['products']:
        own = p.get('image') and p.get('imageSource') not in ('library',) + (('generated', 'placeholder') if force else ())
        if own or (p.get('image') and not force) or p.get('noLibrary'):
            continue
        it = match(cat, p['name'])
        if not it:
            none.append(p['name']); continue
        if not it['ready']:
            waiting.append(f"{p['name']}→#{it['n']}"); continue
        p['image'] = prefix(it); p['imageSource'] = 'library'
        linked.append(p['name'])
    return linked, waiting, none


def apply(args):
    cat = load(); dry = '--dry' in args; force = '--force' in args
    for slug in stores(args):
        path = os.path.join(ROOT, slug, 'menu.json')
        m = json.load(open(path, encoding='utf-8'))
        l, w, n = link(cat, m, lambda it: f"../shared/library/{it['id']}.webp", force)
        if l and not dry:
            with open(path, 'w', encoding='utf-8') as f:
                json.dump(m, f, ensure_ascii=False, indent=1)
        print(f"\n[{slug}] رُبط {len(l)}، ينتظر صورة {len(w)}، بلا مطابقة {len(n)}" + (' (تجربة)' if dry else ''))
        if w: print('  ينتظر:', '، '.join(w))
        if n: print('  بلا مطابقة:', '، '.join(n))


def export(menu, images):
    cat = load(); m = json.load(open(menu, encoding='utf-8'))
    os.makedirs(images, exist_ok=True)
    def pre(it):
        shutil.copy(os.path.join(LIB, it['id'] + '.webp'), os.path.join(images, f"lib-{it['id']}.webp"))
        return f"images/lib-{it['id']}.webp"
    l, w, n = link(cat, m, pre)
    json.dump(m, open(menu, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"رُبط {len(l)}، ينتظر صورة {len(w)}، بلا مطابقة {len(n)}")


def stats():
    cat = load(); used = collections.defaultdict(set); cnt = collections.Counter()
    miss = collections.defaultdict(set)
    for slug in stores(['--all']):
        m = json.load(open(os.path.join(ROOT, slug, 'menu.json'), encoding='utf-8'))
        for p in m['products']:
            it = match(cat, p['name'])
            if it: used[it['id']].add(slug); cnt[it['id']] += 1
            else: miss[norm(re.sub(r'\b(صغير|وسط|كبير|دبل|عادي|ساده|سادة)\b', '', p['name'])).strip()].add(slug)
    ready = sum(it['ready'] for it in cat['items'])
    print(f"المكتبة: {len(cat['items'])} صنفًا، الجاهز منها {ready}\n")
    for it in sorted(cat['items'], key=lambda i: i['n']):
        print(f"#{it['n']:02d} {'✅' if it['ready'] else '⬜'} {it['name']}: {len(used[it['id']])} منيو، {cnt[it['id']]} منتج")
    print('\nأصناف غير مغطاة (في أكثر من منيو أولًا):')
    for k, v in sorted(miss.items(), key=lambda kv: -len(kv[1]))[:30]:
        print(f"  {len(v)} × {k}")


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit()
    c = a[0]
    if c == 'ingest': ingest(a[1], a[a.index('--sheet') + 1] if '--sheet' in a else None)
    elif c == 'apply': apply(a[1:])
    elif c == 'export': export(a[1], a[2])
    elif c == 'split':
        split(a[1], a[2], a[a.index('--grid') + 1], a[a.index('--codes') + 1].split(','))
    elif c == 'match':
        it = match(load(), ' '.join(a[1:])); print(f"#{it['n']} {it['id']} {it['name']}" if it else 'لا مطابقة')
    elif c == 'stats': stats()
    else: print(__doc__)
