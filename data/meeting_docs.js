// Outcome documents per meeting, shown when a square in the meeting row is clicked.
// Written by hand: edit here, then check with `node --check data/meeting_docs.js`.
//
// Keys are the meeting keys in glance_data.js. For each meeting:
//   text   one or two sentences of context (the dates are put in front, from glance_data.js)
//   docs   the documents, in order: title, plus either
//          symbol  UN document symbol; shown in parentheses after the title; opens in the page language
//          url     a direct link, for papers without a symbol (note: shown in its place)
// Texts and titles are translated in i18n/<code>.json under "t", by their exact
// English: after changing one here, change it there too and run i18n/build_i18n.py.
window.MEETING_DOCS = {
  igc1: {
    text: 'States discussed the four package elements. The President was asked to prepare a document with treaty language and options for the next session.',
    docs: [
      { title: 'Statement by the President at the closing of the first session', symbol: 'A/CONF.232/2018/7' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/events/1st-session-intergovernmental-conference-igc-international-legally-binding-instrument-12' }
    ]
  },
  igc2: {
    text: 'Discussions were based on the President\'s aid to negotiations. The President was then asked to prepare a text that states could negotiate.',
    docs: [
      { title: 'Statement by the President at the closing of the second session', symbol: 'A/CONF.232/2019/5' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/events/2nd-session-intergovernmental-conference-igc-conservation-and-sustainable-use-marine/summary' }
    ]
  },
  igc3: {
    text: 'States worked on a draft text of the Agreement for the first time. The President was asked to revise it for the fourth session.',
    docs: [
      { title: 'Statement by the President at the closing of the third session', symbol: 'A/CONF.232/2019/10' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/events/3rd-session-intergovernmental-conference-igc-conservation-and-sustainable-use-marine/summary' }
    ]
  },
  igc4: {
    text: 'Postponed twice because of the COVID-19 pandemic. It was the last session originally planned, and states agreed that another one was needed.',
    docs: [
      { title: 'Report of the conference on its first to fourth sessions', symbol: 'A/CONF.232/2022/4' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-igc4-summary' }
    ]
  },
  igc5: {
    text: 'States did not reach agreement on the text. The session was suspended, to be resumed at a later date.',
    docs: [
      { title: 'Statement by the President after the suspension of the fifth session', symbol: 'A/CONF.232/2022/9' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-igc5-summary' }
    ]
  },
  'igc5.2': {
    text: 'The draft text was finalised on 4 March 2023.',
    docs: [
      // no closing statement or report of its own: the outcome is the draft agreement
      { title: 'Draft agreement as finalised on 4 March 2023', note: 'advance, unedited version, in English',
        url: 'https://www.un.org/bbnj/sites/www.un.org.bbnj/files/draft_agreement_advanced_unedited_for_posting_v1.pdf' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-igc5-resumed-summary' }
    ]
  },
  'igc5.3': {
    text: 'The conference adopted the Agreement on 19 June 2023 and its final report the next day.',
    docs: [
      // the Agreement itself (A/CONF.232/2023/4) is linked from its cover in the row
      { title: 'Report of the conference on its fifth session', symbol: 'A/CONF.232/2023/5' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-igc5-further-resumed-summary' }
    ]
  },
  prepcom1: {
    text: 'First discussions on the rules, bodies and funding of the Agreement. The Co-Chairs were asked to prepare revised texts for the second session.',
    docs: [
      { title: 'Statement by the Co-Chairs at the closing of the first session', symbol: 'A/AC.296/2025/9' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-cop-prepcom1-summary' }
    ]
  },
  prepcom2: {
    text: 'Work continued on draft texts for the first CoP. States interested in hosting the secretariat were invited to send information on their offers.',
    docs: [
      { title: 'Statement by the Co-Chairs at the closing of the second session', symbol: 'A/AC.296/2025/19' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-cop-prepcom2-briefing-note' }
    ]
  },
  prepcom3: {
    text: 'The Preparatory Commission recommended draft rules, decisions and other documents to the first CoP, in ten annexes to its report.',
    docs: [
      { title: 'Report of the Preparatory Commission', symbol: 'A/AC.296/2026/9' },
      { title: 'ENB summary report', url: 'https://enb.iisd.org/marine-biodiversity-beyond-national-jurisdiction-bbnj-cop-prepcom3-summary' }
    ]
  },
  // not in glance_data.js yet: its dates are in build.js (part 'meetings')
  cop1: {
    text: 'The first CoP will meet at UN Headquarters in New York to consider the recommendations of the Preparatory Commission.',
    docs: [
      { title: 'Provisional agenda', symbol: 'BBNJ/COP/1/2027/L.1' },
      { title: 'Annotated provisional agenda', symbol: 'BBNJ/COP/1/2027/3' },
      { title: 'Provisional organisation of work', symbol: 'BBNJ/COP/1/2027/L.2' }
    ]
  }
};
