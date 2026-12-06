// Builds the three KamSathi working papers (Marketing, Technical, GTM) as research-style .docx files.
// usage: node docs/papers/build.js   (writes docs/papers/*.docx)
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, BorderStyle, Header, Footer, PageNumber, LevelFormat, HeadingLevel, TabStopType,
} = require('docx');

const FONT = 'Times New Roman';
const W = 9360; // text width in DXA (US Letter, 1" margins)
const R = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size ?? 22, bold: o.bold, italics: o.italics, color: o.color, superScript: o.sup });

// Shared reference list. Every number in the papers points here.
const REFS = {
  emcap2020: ['Emergence Capital (2020). The State of Technology for Deskless Workers.', 'https://www.emcap.com/technology-for-the-deskless-workforce-2020'],
  emcap2018: ['Emergence Capital (2018). Software for the Workforce Silicon Valley Forgot.', 'https://www.emcap.com/thoughts/software-for-the-workforce-silicon-valley-forgot'],
  census: ['Office of the Registrar General, India (2018). Census 2011, Table C-17: Population by bilingualism and trilingualism.', 'https://www.censusindia.gov.in/nada/index.php/catalog/10262'],
  multiling: ['Wikipedia (2025). Multilingualism in India (tabulation of Census 2011 C-17 English speakers).', 'https://en.wikipedia.org/wiki/Multilingualism_in_India'],
  asi: ['Ministry of Statistics and Programme Implementation (2024). Annual Survey of Industries 2022-23: Summary Results.', 'https://www.mospi.gov.in/sites/default/files/asi_results/ASI%20Summary%20Results%202022-23.pdf'],
  asiPib: ['Press Information Bureau (2024). Annual Survey of Industries (ASI) Results for 2022-23.', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2060292'],
  asiPib2: ['Press Information Bureau (2025). ASI 2022-23: factories and state-wise distribution.', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2114357'],
  plfs: ['Ministry of Statistics and Programme Implementation (2024). Periodic Labour Force Survey Annual Report, July 2023 to June 2024: Press note.', 'https://www.mospi.gov.in/sites/default/files/press_release/Press_note_AR_PLFS_2023_24_22092024.pdf'],
  federal: ['The Federal (2024). While GDP is booming, manufacturing jobs are falling (PLFS 2023-24 industry shares).', 'https://thefederal.com/category/business/while-gdp-is-booming-manufacturing-jobs-are-falling-what-went-wrong-206259'],
  iamai: ['IAMAI and Kantar (2025). Internet in India 2024.', 'https://www.iamai.in/sites/default/files/research/Kantar_%20IAMAI%20report_2024_.pdf'],
  siemens: ['Institute for Supply Management (2024). The Monthly Metric: Unscheduled Downtime (Siemens, The True Cost of Downtime 2024).', 'https://www.ismworld.org/supply-management-news-and-reports/news-publications/inside-supply-management-magazine/blog/2024/2024-08/the-monthly-metric-unscheduled-downtime/'],
  msWti: ['Microsoft (2022). Microsoft announces new research and technology to empower millions of frontline workers (Work Trend Index).', 'https://news.microsoft.com/source/2022/01/12/microsoft-announces-new-research-and-technology-to-empower-millions-of-frontline-workers/'],
  msIndia: ['Microsoft (2022). 88% of frontline workers in India are excited about job opportunities tech creates.', 'https://news.microsoft.com/source/asia/2022/01/13/88-of-frontline-workers-in-india-are-excited-about-job-opportunities-tech-creates/'],
  irc: ['Chambers and Partners (2024). Works Committees and Grievance Redressal under the Industrial Relations Code, 2020.', 'https://chambers.com/articles/works-committees-and-grievance-redressal-under-the-industrial-relations-code-2020'],
  udyam: ['Press Information Bureau (2025). Year End Review 2025: Ministry of Micro, Small and Medium Enterprises.', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2209712'],
  liveCap: ['Google (2026). Live API capabilities guide, Gemini API.', 'https://ai.google.dev/gemini-api/docs/live-api/capabilities'],
  liveWs: ['Google (2026). Live API: WebSockets API reference.', 'https://ai.google.dev/api/live'],
  liveCloud: ['Google Cloud (2026). Gemini Live API overview.', 'https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api'],
  liveRef: ['Google Cloud (2026). Gemini Live API reference (quotas: concurrent sessions and tokens per minute).', 'https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/models/live-api'],
  liveSession: ['Google (2026). Session management with Live API.', 'https://ai.google.dev/gemini-api/docs/live-session'],
  fsBest: ['Firebase (2026). Best practices for Cloud Firestore.', 'https://firebase.google.com/docs/firestore/best-practices'],
  runConc: ['Google Cloud (2026). Maximum concurrent requests for services, Cloud Run.', 'https://docs.cloud.google.com/run/docs/about-concurrency'],
  runWs: ['Google Cloud (2026). Using WebSockets, Cloud Run.', 'https://docs.cloud.google.com/run/docs/triggering/websockets'],
  adk: ['Google (2026). Agent Development Kit documentation.', 'https://google.github.io/adk-docs/'],
  run: ['Google Cloud (2026). Cloud Run documentation.', 'https://cloud.google.com/run/docs'],
  firestore: ['Firebase (2026). Cloud Firestore documentation.', 'https://firebase.google.com/docs/firestore'],
  fbauth: ['Firebase (2026). Firebase Authentication documentation.', 'https://firebase.google.com/docs/auth'],
  site: ['KamSathi (2026). Product website, guide and supervisor portal.', 'https://kamsathi.web.app'],
};

function paper({ file, series, title, authors, abstract, keywords, sections, refs }) {
  const order = []; // reference numbers in order of first citation
  const num = (k) => { if (!REFS[k]) throw new Error('unknown ref ' + k); if (!order.includes(k)) order.push(k); return order.indexOf(k) + 1; };

  // Inline markup: **bold**, *italic*, [@key] or [@a,@b] citations.
  const runs = (text, base = {}) => {
    const out = [];
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[@[^\]]+\])/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(R(text.slice(last, m.index), base));
      const t = m[0];
      if (t.startsWith('[@')) out.push(R(`[${t.slice(1, -1).split(',').map((s) => num(s.trim().replace('@', ''))).join(', ')}]`, { ...base, color: '1F3A93' }));
      else if (t.startsWith('**')) out.push(R(t.slice(2, -2), { ...base, bold: true }));
      else out.push(R(t.slice(1, -1), { ...base, italics: true }));
      last = m.index + t.length;
    }
    if (last < text.length) out.push(R(text.slice(last), base));
    return out;
  };
  const p = (text, o = {}) => new Paragraph({ children: runs(text, o.run), alignment: o.align ?? AlignmentType.JUSTIFIED, spacing: { after: o.after ?? 140, line: 300 }, indent: o.indent, numbering: o.numbering });
  const bullet = (text) => p(text, { numbering: { reference: 'bullets', level: 0 }, after: 60 });

  const table = (head, rows, widths, caption) => {
    const ws = widths.map((w) => Math.round((w / widths.reduce((a, b) => a + b, 0)) * W));
    ws[ws.length - 1] = W - ws.slice(0, -1).reduce((a, b) => a + b, 0);
    const border = { style: BorderStyle.SINGLE, size: 4, color: '999999' };
    const cell = (t, i, header) => new TableCell({
      width: { size: ws[i], type: WidthType.DXA },
      shading: header ? { type: ShadingType.CLEAR, color: 'auto', fill: 'E8EAF2' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      borders: { top: border, bottom: border, left: border, right: border },
      children: [new Paragraph({ children: runs(t, { size: 19, bold: header }), spacing: { after: 0 } })],
    });
    return [
      new Paragraph({ children: [R(caption, { size: 20, bold: true })], alignment: AlignmentType.CENTER, spacing: { before: 120, after: 80 }, keepNext: true }),
      new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, i, true)) }), ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, i)) }))] }),
      new Paragraph({ children: [], spacing: { after: 120 } }),
    ];
  };

  const body = [];
  // Title block
  body.push(new Paragraph({ children: [R(series, { size: 20, italics: true })], alignment: AlignmentType.RIGHT, spacing: { after: 40 } }));
  body.push(new Paragraph({ children: [R('Published by KamSathi, Team Googlu (', { size: 18 }), new ExternalHyperlink({ link: 'https://kamsathi.web.app', children: [new TextRun({ text: 'kamsathi.web.app', font: FONT, size: 18, color: '1F3A93', underline: {} })] }), R(')', { size: 18 })], alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 4 } }, spacing: { after: 280 } }));
  body.push(new Paragraph({ children: [R(title.toUpperCase(), { size: 28, bold: true })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
  body.push(new Paragraph({ children: [R(authors, { size: 23, bold: true })], alignment: AlignmentType.CENTER, spacing: { after: 40 } }));
  body.push(new Paragraph({ children: [R('KamSathi, Team Googlu · Pune, India · December 2026', { size: 21 })], alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 4 } }, spacing: { after: 240 } }));
  body.push(new Paragraph({ children: [R('ABSTRACT: ', { bold: true }), ...runs(abstract, { italics: true })], alignment: AlignmentType.JUSTIFIED, spacing: { after: 160, line: 300 } }));
  body.push(new Paragraph({ children: [R('KEYWORDS: ', { bold: true }), R(keywords)], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 6 } }, spacing: { after: 280 } }));

  sections.forEach((s, i) => {
    body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [R(`${i + 1}. ${s.h.toUpperCase()}`, { bold: true, size: 24 })] }));
    for (const b of s.body) {
      if (typeof b === 'string') body.push(p(b));
      else if (b.sub) body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [R(b.sub, { bold: true, italics: true, size: 22 })] }));
      else if (b.list) b.list.forEach((t) => body.push(bullet(t)));
      else if (b.table) body.push(...table(b.table[0], b.table[1], b.widths, b.caption));
    }
  });

  // References, numbered in order of first citation, every link clickable.
  for (const k of refs ?? []) num(k);
  body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [R('REFERENCES', { bold: true, size: 24 })] }));
  order.forEach((k, i) => {
    const [text, url] = REFS[k];
    body.push(new Paragraph({
      children: [R(`[${i + 1}] ${text} `, { size: 20 }), new ExternalHyperlink({ link: url, children: [new TextRun({ text: url, font: FONT, size: 18, color: '1F3A93', underline: {} })] })],
      indent: { left: 440, hanging: 440 }, spacing: { after: 80 },
    }));
  });

  const doc = new Document({
    creator: 'KamSathi, Team Googlu', title,
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 22, bold: true, italics: true }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 1 } },
      ],
    },
    numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      headers: { default: new Header({ children: [new Paragraph({ children: [R(`KamSathi Working Paper · ${title}`, { size: 17, italics: true, color: '555555' })], alignment: AlignmentType.RIGHT })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }], children: [R('KamSathi Working Paper Series, Vol. 1, December 2026', { size: 17, color: '555555' }), new TextRun({ children: ['\t', PageNumber.CURRENT], font: FONT, size: 18 })] })] }) },
      children: body,
    }],
  });
  return Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(path.join(__dirname, file), buf); console.log('wrote', file); });
}

module.exports = { paper };
if (require.main === module) {
  Promise.all(['marketing', 'technical', 'gtm'].map((n) => paper(require(`./${n}.js`)))).catch((e) => { console.error(e); process.exit(1); });
}
