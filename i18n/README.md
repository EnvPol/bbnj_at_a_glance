# Language versions

The page is in English (`index.html`, `literature.html`) and in the five other UN
languages plus German: Arabic (`ar`), Chinese (`zh`), French (`fr`), Russian (`ru`),
Spanish (`es`) and German (`de`). The language versions (`index.fr.html`,
`literature.fr.html`, ...) are written by a script from the English page; never
edit them by hand.

## Files

| File | What it is |
|------|------------|
| `en.json` | The English text pieces of both pages, as `i18n/extract.py` finds them. Tags are numbered placeholders: `<1>...</1>`, `<2/>`. |
| `<code>.json` | One per language: `html` (the same keys as `en.json`), `t` (sentences the scripts write, keyed by their English), `p` (sentences with a number, one form per plural category), `names` (agenda items, organisations, groups, literature filters), `countries` (by ISO code), `date` (months and date patterns), `meta`. |
| `build_i18n.py` | Writes the language pages and `js/lang/<code>.js`. |
| `extract.py` | Finds the text pieces in a page (used by the build). |
| `../js/i18n.js` | Numbers, dates, plurals and names in the page language (all pages load it; on the English page it changes nothing). |
| `../css/rtl.css` | Right-to-left layout, Arabic pages only. |
| `../css/fonts-intl.css` | Cyrillic and Arabic fonts (local files), translated pages only. |

## After changing the English text or a translation

```
python3 i18n/build_i18n.py          # all languages (or: ... fr de)
```

The build reports, and leaves in English until fixed:
- `NEW TEXT`: an English piece with no entry in `en.json` (new or changed text). Add it to `en.json` with a new key, then to each language file.
- `UNUSED`: an `en.json` entry no longer on the page (delete it here and in the language files).
- `MISSING` / `PLACEHOLDERS differ`: a translation that is missing or whose `<1>` tags do not match the English.

A changed English sentence counts as new text: its old translation stays in the
language file under the old key until it is removed.

## Choices made in the translation

- **Official terms** follow the UN language versions of the Agreement and the UN BBNJ fact sheets (bodies, package elements, "relevant legal instruments and frameworks and relevant global, regional, subregional and sectoral bodies", the "not undermining" of Article 5(2)). German follows the official translation published by the Austrian government (BBNJ-Übereinkommen, maringenetische Ressourcen, gebietsbezogene Managementinstrumente, Wissenschaftlich-technisches Organ), except Clearing-House-Mechanismus, UN (not VN) and Verabschiedung (not Annahme), on the proofreader's advice (Emil, 2026-12-21). Spanish uses informales and agenda instead of the UN terms oficiosas and programa; official document titles keep the UN terms.
- **Meeting codes** (IGC-1, PrepCom-1, CoP-1) stay the same in every language, because they label the charts, except French, which uses CIG-1 (Emil, 2026-12-21; `names` in `fr.json`); the text introduces them with the full name in the language.
- **"Statement"** is rendered as interventions in French and Spanish (interventions, intervenciones), выступления (Russian), 发言 (Chinese), مداخلات (Arabic) and Redebeiträge (German).
- **"BBNJ"** stays as an acronym (Accord BBNJ, Acuerdo BBNJ, 《BBNJ协定》, اتفاق BBNJ, BBNJ-Übereinkommen); Russian uses Соглашение БРПНЮ. The hover box on "The BBNJ Agreement" gives the official title.
- **Country names** are UN short names (UNTERM) in the UN languages; German uses the usual German short forms (CLDR, a few adjusted, e.g. Staat Palästina, Heiliger Stuhl, Russische Föderation).
- **Not translated:** titles of publications and journals, the citation's title, the names of people, of the projects and of NGOs without an official name in the language. Russian writes the chairs' names in Cyrillic (UN practice) and the authors' names in Latin, so they can be found in the literature.
- **Arabic:** UN month names (كانون الثاني/يناير ...), Western digits, right-to-left page; charts, globes and the meeting row stay left to right with Arabic labels; organisation acronyms on the two charts stay in Latin letters (full Arabic names on hover), because the full names do not fit.
- **Chinese:** 主要问题 (package elements) and 跨领域问题 (cross-cutting) on the proofreader's advice, instead of the UN terms 一揽子事项 and 通贯性问题 (Emil, 2026-12-21); organisation labels on the charts as in English, Chinese full names on hover; no italics (journal names upright); the system's Chinese font is used (none is bundled).
