# build_i18n.py: writes the language versions of the page from the English one.
#
#   python3 i18n/build_i18n.py            (from the bbnj_web folder; all languages)
#   python3 i18n/build_i18n.py fr de      (only these)
#   python3 i18n/build_i18n.py --check    (report only, writes nothing)
#
# For each language in LANGS it reads i18n/<code>.json and writes
#   index.<code>.html, literature.<code>.html   the pages, text replaced
#   js/lang/<code>.js                           words the scripts write (window.GL_I18N)
#
# How the text is found: i18n/extract.py lists the text pieces of the English
# page (a run of text between two block tags, with links, bold etc. kept inside).
# In i18n/en.json each piece is written with its tags as numbered placeholders:
# <1>...</1> for a tag pair, <2/> for a single tag. The translation uses the same
# placeholders, and they are put back as the original tags, so links, classes
# and live numbers never need to be copied by hand.
#
# Run it again after any change to the English text or a translation. It reports
#   - English pieces that have no entry in en.json (new or changed text: add them,
#     then translate them; until then they stay in English on the other pages)
#   - en.json entries no longer found in the page
#   - translations that are missing or whose placeholders do not match.
# The English page itself is never changed by this script.
import html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from extract import pieces, ATTRS  # noqa: E402

PAGES = ['index.html', 'literature.html']
LANGS = ['ar', 'zh', 'fr', 'ru', 'es', 'de']
KEEP_ENT = re.compile(r'&(nbsp|#8209|#160);')


def tokenise(raw):
    """English source piece -> (text with <n> placeholders, list of tags by number)."""
    tags, out, stack = {}, [], []
    pos, num = 0, 0
    for m in re.finditer(r'<svg.*?</svg>|<[^>]+>', raw, re.S):
        out.append(text_part(raw[pos:m.start()]))
        tag = m.group(0)
        name = (re.match(r'</?\s*([a-zA-Z0-9]+)', tag) or [None, 'svg'])[1].lower()
        if tag.startswith('<svg'):
            num += 1; tags[num] = tag; out.append('<%d/>' % num)
        elif tag.startswith('</'):
            for i in range(len(stack) - 1, -1, -1):
                if stack[i][1] == name:
                    n = stack[i][0]; del stack[i:]; break
            else:
                raise ValueError('unmatched end tag in piece: ' + raw[:80])
            tags[str(n) + 'e'] = tag
            out.append('</%d>' % n)
        elif tag.endswith('/>') or name in ('br', 'img', 'input', 'wbr'):
            num += 1; tags[num] = tag; out.append('<%d/>' % num)
        else:
            num += 1; tags[num] = tag; stack.append((num, name)); out.append('<%d>' % num)
        pos = m.end()
    out.append(text_part(raw[pos:]))
    return ''.join(out), tags


def text_part(s):
    # entities to characters, except the invisible ones (kept readable for reviewers)
    keep = {}
    def hold(m):
        k = '\x00%d\x00' % len(keep); keep[k] = m.group(0); return k
    s = KEEP_ENT.sub(hold, s)
    s = html.unescape(s)
    s = re.sub(r'\s+', ' ', s)
    for k, v in keep.items():
        s = s.replace(k, v)
    return s


def esc_text(s):
    s = re.sub(r'&(?!(nbsp|#8209|#160);)', '&amp;', s)
    return s.replace('>', '&gt;')


def untokenise(tr, tags):
    out, pos = [], 0
    for m in re.finditer(r'<(/?)(\d+)(/?)>', tr):
        out.append(esc_text(tr[pos:m.start()]))
        n = m.group(2)
        out.append(tags[n + 'e'] if m.group(1) else tags[int(n)])
        pos = m.end()
    out.append(esc_text(tr[pos:]))
    return ''.join(out)


def placeholders(s):
    return sorted(re.findall(r'</?\d+/?>', s))


def esc_attr(s):
    return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')


def load(code):
    with open(os.path.join(HERE, code + '.json'), encoding='utf-8') as f:
        d = json.load(f)
    if code == 'fr':                                  # French spacing: no-break space before : ; ? ! and inside « »
        d = walk(d, french)
    return d


def french(s):
    s = re.sub(r' ([:;?!»])', '\u00a0\\1', s)
    return s.replace('« ', '«\u00a0')


def walk(x, f):
    if isinstance(x, dict):
        return {k: (x[k] if k in ('meta', 'countries') else walk(x[k], f)) for k in x}
    if isinstance(x, list):
        return x
    return f(x) if isinstance(x, str) else x


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    check = '--check' in sys.argv
    langs = args or LANGS
    en = load('en')
    en_html = en['html']                              # key -> English with placeholders
    by_text = {}
    for k, v in en_html.items():
        by_text.setdefault(v, k)
    problems = 0

    # pieces of each page, tokenised once
    page_pieces = {}
    seen_keys = set()
    for page in PAGES:
        src = open(os.path.join(ROOT, page), encoding='utf-8').read()
        spans, _ = pieces(src)
        items = []
        for a, b in spans:
            tok, tags = tokenise(src[a:b])
            if not re.search(r'[A-Za-z]{2}', re.sub(r'</?\d+/?>', '', tok)):
                continue                              # symbols only (the minus button)
            key = by_text.get(tok)
            if key is None:
                print('NEW TEXT (not in en.json) in %s: %s' % (page, tok[:120])); problems += 1
            else:
                seen_keys.add(key)
            items.append((a, b, key, tags))
        page_pieces[page] = (src, items)
    for k, v in en_html.items():
        if k not in seen_keys and '.attr.' not in k:
            print('UNUSED en.json entry (no longer in the page): %s' % k); problems += 1
    en_attr = {v: k for k, v in en_html.items() if '.attr.' in k}

    for code in langs:
        tr = load(code)
        th = tr.get('html', {})
        meta = tr['meta']
        for k, v in en_html.items():
            if k not in th or not str(th[k]).strip():
                print('[%s] MISSING translation: %s' % (code, k)); problems += 1
            elif placeholders(v) != placeholders(th[k]):
                print('[%s] PLACEHOLDERS differ in %s: %s vs %s' % (code, k, placeholders(v), placeholders(th[k]))); problems += 1
        for k in th:
            if k not in en_html:
                print('[%s] EXTRA key not in en.json: %s' % (code, k)); problems += 1
        if check:
            continue

        for page in PAGES:
            src, items = page_pieces[page]
            out = src
            for a, b, key, tags in sorted(items, key=lambda x: -x[0]):
                if key and th.get(key):
                    out = out[:a] + untokenise(th[key], tags) + out[b:]
            # text attributes (alt, aria-label, title, placeholder, meta description)
            def attr(m):
                tag = m.group(0)
                if tag.startswith('<!--') or 'class="gl-lang"' in tag or 'class="gl-lang-a"' in tag:
                    return tag
                def one(mm):
                    k = en_attr.get(mm.group(2))
                    if mm.group(1) in ATTRS and k and th.get(k):
                        return ' %s="%s"' % (mm.group(1), esc_attr(html.unescape(th[k])))
                    return mm.group(0)
                return re.sub(r'\s([a-z-]+)="([^"]*)"', one, tag)
            out = re.sub(r'<!--.*?-->|<[a-zA-Z][^>]*>', attr, out, flags=re.S)
            out = page_setup(out, page, code, meta, tr)
            name = page.replace('.html', '.%s.html' % code)
            with open(os.path.join(ROOT, name), 'w', encoding='utf-8') as f:
                f.write(out)
        write_js(code, tr)
        print('[%s] written' % code)
    print('%d problem(s)' % problems)


def page_setup(out, page, code, meta, tr):
    rtl = meta.get('rtl')
    out = re.sub(r'<html lang="[^"]*">', '<html lang="%s"%s>' % (meta['html_lang'], ' dir="rtl"' if rtl else ''), out, count=1)
    # links between the two pages stay in the same language (not the language links)
    def link(m):
        tag = m.group(0)
        if 'hreflang=' in tag:
            return tag
        return tag.replace('href="literature.html"', 'href="literature.%s.html"' % code).replace('href="index.html"', 'href="index.%s.html"' % code)
    out = re.sub(r'<a\b[^>]*>', link, out)
    # language switch with this language marked
    out = re.sub(r'<div class="gl-lang">.*?</div>', lambda m: switch(page, code), out, flags=re.S)
    # language files and styles
    css = '<link rel="stylesheet" href="css/fonts-intl.css">\n'
    if rtl:
        css += '<link rel="stylesheet" href="css/rtl.css">\n'
    if tr.get('t', {}).get(' (active)'):
        css += '<style>.lit-shell .lit-ftoggle.is-on span::after { content: "%s"; }</style>\n' % tr['t'][' (active)'].replace('"', '\\"')
    out = out.replace('</head>', css + '</head>', 1)
    out = out.replace('<script src="js/i18n.js"></script>',
                      '<script src="js/lang/%s.js"></script>\n<script src="js/i18n.js"></script>' % code, 1)
    return out


SWITCH = [('ar', 'العربية'), ('zh', '中文'), ('en', 'English'), ('fr', 'Français'),
          ('ru', 'Русский'), ('es', 'Español'), ('de', 'Deutsch')]


def switch(page, cur):
    base = page.replace('.html', '')
    a = []
    for c, n in SWITCH:
        href = page if c == 'en' else '%s.%s.html' % (base, c)
        lg = {'en': 'en-GB', 'zh': 'zh-Hans'}.get(c, c)
        a.append('<a class="gl-lang-a" href="%s" hreflang="%s" lang="%s"%s>%s</a>' % (
            href, lg, lg, ' aria-current="true"' if c == cur else '', n))
    return '<div class="gl-lang">' + ''.join(a) + '</div>'


def write_js(code, tr):
    keep = {k: tr[k] for k in ('t', 'p', 'names', 'countries', 'date') if k in tr}
    meta = tr['meta']
    data = {'lang': code, 'locale': meta['locale'], 'rtl': bool(meta.get('rtl'))}
    data.update(keep)
    os.makedirs(os.path.join(ROOT, 'js', 'lang'), exist_ok=True)
    with open(os.path.join(ROOT, 'js', 'lang', code + '.js'), 'w', encoding='utf-8') as f:
        f.write('// Written by i18n/build_i18n.py from i18n/%s.json. Do not edit: edit the json and run the build.\n' % code)
        f.write('window.GL_I18N = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main()
