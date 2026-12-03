# Lists the translatable pieces of an HTML page, as they are written in the source.
#
# A piece is a run of text between two "boundary" tags, with any inline tags
# inside it kept as they are (links, bold, italics, the hover boxes, the numbers
# filled in by build.js). Text attributes (alt, aria-label, title, placeholder,
# meta description) are pieces too. build_i18n.js finds each English piece in
# the page again and puts the translation in its place.
#
#   python3 i18n/extract.py index.html literature.html   (prints JSON)
#
# Used to start i18n/en.json and to check it still covers the page
# (build_i18n.js also reports pieces that are no longer found).
import json, re, sys

ATTRS = ('alt', 'aria-label', 'title', 'placeholder', 'content')
VOID = {'img', 'br', 'input', 'meta', 'link', 'source', 'hr', 'wbr'}
INLINE = {'a', 'b', 'i', 'em', 'strong', 'code', 'br'}
# spans and buttons that are part of a sentence (hover boxes, live numbers,
# hover/tap wording); every other span is a boundary
INLINE_CLASS = re.compile(r'gl-pop|gl-hov|gl-tap|gl-count|gl-hs-n')
SKIP_CLASS = re.compile(r'gl-pub-t|gl-pub-a|gl-pub-yr|id="lit-query"|gl-lang')
TRACK = {'span', 'button', 'a', 'code', 'select', 'option', 'div', 'p', 'li', 'h1', 'h2', 'h3',
         'label', 'summary', 'figcaption', 'ol', 'ul', 'section', 'nav', 'header', 'footer',
         'main', 'details', 'figure', 'title', 'noscript', 'b', 'i', 'em', 'strong', 'head', 'body', 'html', 'form'}


def tokens(src):
    pos = 0
    for m in re.finditer(r'<!--.*?-->|<script.*?</script>|<style.*?</style>|<svg.*?</svg>|<[^>]+>', src, re.S):
        if m.start() > pos:
            yield ('text', pos, m.start())
        yield ('tag', m.start(), m.end())
        pos = m.end()
    if pos < len(src):
        yield ('text', pos, len(src))


def start_inline(name, tag):
    if name in INLINE:
        return True
    if name == 'span' and (INLINE_CLASS.search(tag) or 'data-gl' in tag):
        return True
    if name == 'button' and 'gl-pop-btn' in tag:
        return True
    return False


def trim(seg):
    # drop tags at the edges that do not belong to the text: an icon at the end,
    # a link or span wrapped around the whole piece, an end tag left over
    while True:
        old = seg
        seg = re.sub(r'\s*<svg.*?</svg>\s*$', '', seg, flags=re.S).strip()
        m = re.match(r'^<([a-z]+)\b[^>]*>(.*)</\1>$', seg, re.S)
        if m and m.group(2).count('<' + m.group(1)) == 0:
            seg = m.group(2).strip()
        m = re.match(r'^<([a-z]+)\b[^>]*>', seg)
        if m and ('</' + m.group(1) + '>') not in seg:
            seg = seg[m.end():].strip()
        m = re.search(r'</([a-z]+)>$', seg)
        if m and ('<' + m.group(1)) not in seg:
            seg = seg[:m.start()].strip()
        if seg == old:
            return seg


def pieces(src):
    out, attrs = [], []
    run = None
    stack = []
    skip = 0

    def flush():
        nonlocal run
        if run:
            txt = src[run[0]:run[1]]
            plain = re.sub(r'<[^>]+>', '', txt)
            if re.search(r'[A-Za-z]{2}', plain):
                tt = trim(txt)
                at = run[0] + txt.index(tt)
                out.append((at, at + len(tt)))
        run = None

    for kind, s, e in tokens(src):
        if kind == 'text':
            if skip:
                continue
            seg = src[s:e]
            if seg.strip():
                a = s + (len(seg) - len(seg.lstrip()))
                b = e - (len(seg) - len(seg.rstrip()))
                if run is None:
                    run = [a, b]
                else:
                    run[1] = b
            continue
        tag = src[s:e]
        if tag.startswith('<!--') or tag.startswith('<script') or tag.startswith('<style'):
            flush()
            continue
        if tag.startswith('<svg'):
            if run is not None and not skip:
                run[1] = e
            continue
        if not skip:
            for k, v in re.findall(r'\s([a-z-]+)="([^"]*)"', tag):
                if k in ATTRS and re.search(r'[A-Za-z]{2}', v) and 'width=' not in v and not v.startswith('http'):
                    attrs.append(v)
        m = re.match(r'</?\s*([a-zA-Z0-9]+)', tag)
        name = m.group(1).lower() if m else ''
        closing = tag.startswith('</')
        selfclose = tag.endswith('/>') or name in VOID
        if selfclose:
            inl = name in INLINE
        elif not closing:
            if SKIP_CLASS.search(tag):
                flush(); skip += 1; stack.append(('skip', name)); continue
            inl = start_inline(name, tag)
            if name in TRACK:
                stack.append((inl, name))
        else:
            inl = False
            for i in range(len(stack) - 1, -1, -1):
                if stack[i][1] == name:
                    inl = stack[i][0]
                    del stack[i:]
                    break
            if inl == 'skip':
                skip -= 1
                continue
        if skip:
            continue
        if inl is True:
            if run is not None:
                run[1] = e
            elif not closing:
                run = [s, e]
        else:
            flush()
    flush()
    return out, attrs


if __name__ == '__main__':
    res = {}
    for f in sys.argv[1:]:
        src = open(f, encoding='utf-8').read()
        k, a = pieces(src)
        k = [src[x:y] for x, y in k]
        seen, kk = set(), []
        for x in k:
            if x not in seen:
                seen.add(x); kk.append(x)
        res[f] = {'text': kk, 'attrs': sorted(set(a))}
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)
