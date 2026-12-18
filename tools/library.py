#!/usr/bin/env python3
"""مكتبة الصور الجاهزة للمنيوهات (shared/library).

الأوامر:
  ingest <folder> [--sheet out.png]   يدخل الصور المولّدة (اسم الملف رقم الصنف مثل 07.png أو معرّفه مثل liver.png):
                                      قص مربع من الوسط، 800px، WebP، ثم يعلّم الصنف جاهزًا في catalog.json
  apply <slug ...|--all> [--dry] [--force]
                                      يربط منتجات المنيوهات البسيطة التي بلا صورة بصورة المكتبة المطابقة
                                      (--force يستبدل صور المكتبة القديمة فقط، ولا يلمس صور المحل أبدًا)
  export <menu.json> <images_dir>     للمنيو المركّبة: ينسخ الصور المطابقة إلى images/lib-<id>.webp ويربطها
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
        # إزالة رمز الكتالوج الصغير أسفل اليمين: قص 10% من الأسفل و5% من كل جانب (يبقى مربعًا)
        s2 = im.size[0]; m = round(s2 * 0.05)
        im = im.crop((m, 0, s2 - m, s2 - 2 * m))
        im = im.resize((cat['size'], cat['size']), Image.LANCZOS)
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


def stores(args):
    if '--all' in args or not [a for a in args if not a.startswith('--')]:
        return sorted(p.split(os.sep)[-2] for p in glob.glob(os.path.join(ROOT, '*', 'menu.json')))
    return [a for a in args if not a.startswith('--')]


def link(cat, m, prefix, force=False):
    """يربط المنتجات بلا صورة. يعيد (ربط, مطابق_غير_جاهز, غير_مطابق)."""
    linked, waiting, none = [], [], []
    for p in m['products']:
        own = p.get('image') and p.get('imageSource') != 'library'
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
    elif c == 'match':
        it = match(load(), ' '.join(a[1:])); print(f"#{it['n']} {it['id']} {it['name']}" if it else 'لا مطابقة')
    elif c == 'stats': stats()
    else: print(__doc__)
