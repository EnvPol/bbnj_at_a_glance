// i18n.js: words, numbers, dates and names for the language versions of the page.
//
// The English page has no language file: every helper below then returns the
// English it was given. A translated page (index.fr.html etc., written by
// i18n/build_i18n.py) loads js/lang/<code>.js first, which sets
// window.GL_I18N from i18n/<code>.json:
//   t:         sentences the scripts write, keyed by their English text
//   p:         the same for sentences with a count (plural forms by Intl.PluralRules)
//   names:     names from the data (agenda items, organisations, blocs), keyed by English
//   countries: country names by ISO 3166 alpha-2 code (UN short names)
//   date:      month names and date patterns
// Plain ES5. Check with `node --check js/i18n.js`.
(function () {
  'use strict';
  var L = window.GL_I18N || {};
  var lang = L.lang || 'en';
  var locale = L.locale || 'en-GB';
  var T = L.t || {}, P = L.p || {}, N = L.names || {}, C = L.countries || {};

  // English plural forms, by key (the translations give their own forms per key)
  var EN_P = {
    statements:      { one: '{n} statement', other: '{n} statements' },
    states:          { one: '{n} state', other: '{n} states' },
    states_eu:       { one: '{n} state and the EU', other: '{n} states and the EU' },
    statements_so_far: { one: '{date}: <b>{n}</b> statement', other: '{date}: <b>{n}</b> statements' },
    papers:          { one: '{n} paper', other: '{n} papers' },
    publications:    { one: '{n} publication', other: '{n} publications' },
    show_all_pubs:   { one: 'Show all {n} publications', other: 'Show all {n} publications' },
    selected:        { one: '{n} selected', other: '{n} selected' },
    mentions_ifbs:   { one: '{n} mention of IFBs', other: '{n} mentions of IFBs' },
    appears_in:      { one: 'Appears in {n} statement', other: 'Appears in {n} statements' },
    and_more:        { one: 'and {n} more', other: 'and {n} more' },
    link_pair:       { one: '{n} statement links {a} to {b}', other: '{n} statements link {a} to {b}' },
    hours_speaking:  { one: '{n} hours of speaking time', other: '{n} hours of speaking time' },
    top_n:           { one: 'Top {n} at the IGCs and PrepComs.', other: 'Top {n} at the IGCs and PrepComs.' },
    of_pubs:         { one: '{k} of {n} publications', other: '{k} of {n} publications' }
  };
  var EN_DATE = {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
             'September', 'October', 'November', 'December'],
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    dmy: '{d} {M} {y}',                    // a full date
    my: '{M} {y}',                         // month and year
    dmy_short: '{d} {m} {y}',              // growth chart hover (short month)
    range_d: '{d1} to {d2} {M} {y}',       // same month
    range_m: '{d1} {M1} to {d2} {M2} {y}', // same year
    range_y: '{d1} {M1} {y1} to {d2} {M2} {y2}'
  };
  var D = {};
  for (var k in EN_DATE) D[k] = EN_DATE[k];
  for (var k2 in (L.date || {})) D[k2] = L.date[k2];   // also months_gen (Russian), first (French 1er), colon

  function sub(s, v) {
    if (!v) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? v[k] : m; });
  }
  var nf = null, pr = null;
  try { nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }); } catch (e) { nf = null; }
  try { pr = new Intl.PluralRules(locale); } catch (e) { pr = null; }
  // whole numbers: 29,344 in English, 29 344 in French, 29.344 in German ...
  function fmt(n) {
    n = Math.round(+n || 0);
    if (nf && lang !== 'en') return nf.format(n);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  // one decimal place: 2.5 or 2,5
  function dec(n, d) {
    d = d === undefined ? 1 : d;
    if (lang === 'en') return (+n).toFixed(d);
    try { return new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(+n); }
    catch (e) { return (+n).toFixed(d); }
  }
  function t(en, v) {
    var s = T[en];
    return sub(typeof s === 'string' ? s : en, v);
  }
  // a sentence with a count: forms by plural category (one, two, few, many, other, zero)
  function p(key, n, v) {
    var forms = P[key] || EN_P[key];
    if (!forms) return String(n);
    var cat = 'other';
    if (pr && lang !== 'en') { try { cat = pr.select(n); } catch (e) { cat = 'other'; } }
    else cat = n === 1 ? 'one' : 'other';
    if (n === 0 && forms.zero) cat = 'zero';
    var s = forms[cat] || forms.other;
    var vv = { n: fmt(n) };
    for (var q in v) vv[q] = v[q];
    return sub(s, vv);
  }
  function name(en) { return (en && N[en]) || en; }
  function country(iso2, en) { return (iso2 && C[String(iso2).toLowerCase()]) || name(en); }

  // ---- dates
  function parts(iso) { var a = String(iso).split('-'); return { y: +a[0], m: +a[1], d: +a[2] }; }
  function day(d) { return (D.first && d === 1) ? D.first : String(d); }   // French: 1er
  function M(m, gen) { return ((gen && D.months_gen) || D.months)[m - 1]; }
  function date(iso) {
    var q = parts(iso);
    return sub(D.dmy, { d: day(q.d), M: M(q.m, true), m: q.m, y: q.y });
  }
  function monthYear(iso) {
    var q = parts(iso);
    return sub(D.my, { M: M(q.m), m: q.m, y: q.y });
  }
  function shortDate(d, m, y) {                         // m: 1 to 12
    return sub(D.dmy_short, { d: day(d), m: D.short[m - 1], mm: m, y: y });
  }
  function range(a, b) {
    var x = parts(a), z = parts(b);
    var pat = x.y !== z.y ? D.range_y : x.m !== z.m ? D.range_m : D.range_d;
    return sub(pat, { d1: day(x.d), d2: day(z.d), M: M(z.m, true), M1: M(x.m, true), M2: M(z.m, true),
                      m1: x.m, m2: z.m, m: z.m, y: z.y, y1: x.y, y2: z.y });
  }
  // English date strings from the data ("26 November 2026") back to ISO
  function enIso(s) {
    var m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(String(s).trim());
    if (!m) return null;
    var mi = EN_DATE.months.indexOf(m[2]);
    if (mi < 0) return null;
    return m[3] + '-' + ('0' + (mi + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  function enDate(s) { if (lang === 'en') return s; var iso = enIso(s); return iso ? date(iso) : s; }
  // "4 to 17 September 2018", "25 March to 5 April 2019", also "... 2019 to ... 2020"
  function enRange(s) {
    if (lang === 'en') return s;
    var m = /^(\d{1,2})(?: ([A-Za-z]+))?(?: (\d{4}))? to (\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(String(s).trim());
    if (!m) return s;
    var m2 = EN_DATE.months.indexOf(m[5]) + 1, m1 = m[2] ? EN_DATE.months.indexOf(m[2]) + 1 : m2;
    var y2 = +m[6], y1 = m[3] ? +m[3] : y2;
    if (m1 < 1 || m2 < 1) return s;
    function iso(y, mo, d) { return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); }
    return range(iso(y1, m1, +m[1]), iso(y2, m2, +m[4]));
  }
  // "IGC-1: 4 to 17 September 2018" (meeting hover text from the data)
  function enTip(s) {
    if (lang === 'en') return s;
    var i = String(s).indexOf(': ');
    if (i < 0) return s;
    var rest = s.slice(i + 2), out = enRange(rest);
    if (out === rest) { var iso = enIso(rest); if (iso) out = date(iso); }
    return s.slice(0, i) + sub(D.colon || ': ', {}) + out;
  }

  window.GLT = {
    lang: lang, locale: locale, rtl: !!L.rtl,
    t: t, p: p, fmt: fmt, dec: dec, name: name, country: country,
    date: date, monthYear: monthYear, shortDate: shortDate, range: range,
    enDate: enDate, enRange: enRange, enTip: enTip, enIso: enIso,
    months: D.months
  };
})();
