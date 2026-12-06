module.exports = {
  file: 'KamSathi - Marketing Documentation.docx',
  series: 'KamSathi Working Paper Series · Vol. 1, No. 1 · December 2026',
  title: 'Giving the Shop Floor a Voice: Marketing Strategy for a Multilingual Voice Companion for Frontline Workers',
  authors: 'Dhruv Chaturvedi and Kunal Gola',
  abstract: 'This paper sets out the marketing strategy for KamSathi, a voice companion that lets factory and other frontline workers report machine breakdowns, apply for leave, understand their pay and raise complaints by speaking in their own language. We review public evidence on the size of the deskless workforce, the language profile of Indian workers and the cost of unplanned downtime, define the buyer and user personas, and derive a positioning built on three promises: spoken, confirmed and connected. We then describe the brand system, the channel and content plan, three launch campaigns and the metrics used to judge them. The evidence suggests that the problem is large and under-served: roughly 2.7 billion people work away from a desk, fewer than 11 percent of Indians report speaking English, and unplanned downtime costs the world\'s largest companies an estimated 11 percent of revenue. KamSathi\'s marketing therefore leads with outcomes plant managers already measure (downtime, response time, attrition) and with a product experience a worker understands in seconds.',
  keywords: 'frontline workers, deskless workforce, voice AI, multilingual, manufacturing, India, positioning, brand strategy',
  sections: [
    { h: 'Introduction', body: [
      'Most workplace software assumes a desk, a keyboard and fluent English. On a factory floor none of the three is a safe assumption. Workers who notice a fault, need leave or want to raise a grievance usually have to find a supervisor in person, fill a paper form, or wait. Small problems become lost shifts.',
      'KamSathi replaces that friction with one sentence. A worker says “Hi KamSathi”, describes the problem in Hindi, Hinglish, Tamil, Marathi or any of 29 supported languages, hears the request read back, says yes, and receives a receipt with a reference number. Behind the scenes the request becomes a maintenance ticket, a Salesforce case and a ServiceNow incident, or an HR request, and appears live in the supervisor portal [@site].',
      'This paper describes how we take that product to market: the evidence for the problem (Section 2), who we market to (Section 3), what we say (Section 4), how the brand looks and sounds (Section 5), where we say it (Section 6), the first campaigns (Section 7), how we measure them (Section 8) and the risks (Section 9).',
    ] },
    { h: 'Market context and evidence', body: [
      'We relied only on published, linkable sources for market facts. Table 1 summarises the figures used throughout this paper; each is cited to its source.',
      { table: [['Indicator', 'Value', 'Source'], [
        ['Deskless workers worldwide', 'About 2.7 billion, around 80% of the global workforce', '[@emcap2020]'],
        ['Deskless workers unsatisfied with their workplace technology', '62%', '[@emcap2020]'],
        ['Share of venture investment going to deskless technology (2018)', 'Less than 1%', '[@emcap2018]'],
        ['People in India who speak English (first, second or third language)', 'About 129 million, about 10.6% of the population', '[@census, @multiling]'],
        ['Factories in India (ASI 2022-23)', '2,53,334', '[@asiPib2]'],
        ['Persons engaged in Indian factories (ASI 2022-23)', '1,84,94,962 (about 90 per operating factory)', '[@asi]'],
        ['Manufacturing share of India\'s workers (PLFS 2023-24)', '11.4%', '[@plfs, @federal]'],
        ['Active internet users in India (2024)', '886 million, 55% of them rural', '[@iamai]'],
        ['Internet users accessing content in Indic languages', '98% (870 million)', '[@iamai]'],
        ['Cost of unplanned downtime, Fortune Global 500', 'About US$1.4 trillion a year, 11% of revenue', '[@siemens]'],
        ['Frontline workers excited about the job opportunities technology creates', '63% globally; 88% in India', '[@msWti, @msIndia]'],
      ]], widths: [4, 3.2, 1.6], caption: 'Table 1. Key market indicators and their sources' },
      'Three conclusions follow. First, the audience is very large and historically neglected by software investment [@emcap2020, @emcap2018]. Second, in India a text-and-English interface excludes most workers, while Indic-language use online is now the norm [@census, @iamai]. Third, the economic pain sits with the buyer: every unreported or slowly reported fault extends downtime, which the largest manufacturers already value at 11 percent of revenue [@siemens].',
      'There is also a regulatory pull. Under Section 4 of the Industrial Relations Code, 2020, every industrial establishment with twenty or more workers must have a Grievance Redressal Committee [@irc]. A simple, auditable and optionally anonymous channel for raising grievances supports that obligation.',
    ] },
    { h: 'Target segments and personas', body: [
      'KamSathi has two audiences: buyers, who pay and are judged on plant outcomes, and users, whose daily experience decides adoption. Marketing must persuade the first and delight the second.',
      { table: [['Persona', 'Role and context', 'What they need to hear'], [
        ['Plant head', 'Owns output, downtime and cost targets for one or more plants', 'Faults reported in seconds, fewer lost shifts, live visibility without new headcount'],
        ['Maintenance manager', 'Runs technicians and the CMMS or ServiceNow queue', 'Complete tickets with machine, history and language; no duplicates; repeat faults linked'],
        ['HR head', 'Handles leave, payroll questions, grievances and compliance', 'Fewer walk-in queries, anonymous complaints handled properly, an audit trail'],
        ['IT or digital lead', 'Approves integrations and security', 'Salesforce and ServiceNow connectors, Firebase sign-in, least privilege, nothing filed without confirmation'],
        ['Frontline worker', 'Machine operator, packer or technician; often not comfortable in English; low-cost Android phone', '“Bas boliye, kaam ho jaayega”: speak in your language and it gets done'],
        ['Investor or sponsor', 'Funds pilots or the company', 'A large, under-served market, a working product and a clear path to revenue'],
      ]], widths: [1.6, 3, 3.6], caption: 'Table 2. Buyer and user personas' },
      'Our beachhead is the Indian organised manufacturing sector: 2,53,334 factories employing about 1.85 crore people [@asiPib2, @asi]. The largest employer states, Tamil Nadu, Maharashtra, Gujarat, Uttar Pradesh and Karnataka, define where field marketing concentrates first [@asiPib].',
    ] },
    { h: 'Positioning and value proposition', body: [
      { sub: '4.1 Positioning statement' },
      'For plant and HR leaders in Indian manufacturing who need every frontline problem reported and resolved fast, KamSathi is a voice companion that lets any worker get work done by speaking in their own language. Unlike forms, portals and English-only apps, every request is read back, confirmed, filed in the systems the company already runs, and followed through with a receipt.',
      { sub: '4.2 Three messaging pillars' },
      { list: [
        '**Spoken.** No typing, no English, no training. A worker who can talk can use KamSathi, including “Hi KamSathi” hands-free on the Home screen.',
        '**Confirmed.** Nothing is filed without a clear yes, and nothing is announced before the backend has done it. Every action ends with a reference number.',
        '**Connected.** Requests become Salesforce cases, ServiceNow incidents and HR records in seconds, and appear live in the supervisor portal.',
      ] },
      { sub: '4.3 Proof points' },
      'Each pillar is backed by something a prospect can try: the public demo film, the judge and demo logins in the KamSathi guide, and the explore mode of the supervisor portal, which shows a full sample plant without an account [@site].',
    ] },
    { h: 'Brand identity', body: [
      'The brand is personified by **Sathi**, a friendly speech-bubble character in a yellow hard hat with a headset. Sathi blinks, glances and gestures in the app and on the website, and narrates the first-run tour in the worker\'s own language. The character makes a serious enterprise product approachable for first-time smartphone users.',
      { list: [
        '**Voice and tone:** warm, short and respectful; the way a helpful senior colleague speaks. Hinglish is welcome; jargon is not.',
        '**Colour:** the app\'s indigo (#4F5BF0) for actions, a cool light background, deep navy for premium sections, and safety yellow reserved for the hard hat.',
        '**Type:** a bold display face for headlines and a highly legible text face, with Noto Sans Devanagari so Indic scripts render cleanly.',
        '**Imagery:** real factory moments and real app screens. No stock-photo offices.',
      ] },
    ] },
    { h: 'Channels and content plan', body: [
      { table: [['Channel', 'Purpose', 'Primary content'], [
        ['Website (kamsathi.web.app)', 'Explain, prove and convert', 'Scroll story, live demo film, rollout journey, pricing, sponsor and pilot form'],
        ['Supervisor portal explore mode', 'Let buyers try before talking to sales', 'Sample plant data; any action opens plans and a contact form'],
        ['KamSathi guide', 'Make trials effortless', 'Picture-book guide with logins, safe APK install and a 3-minute test'],
        ['LinkedIn and founder posts', 'Reach plant, HR and IT leaders', 'Build-in-public updates, short demo clips, customer stories'],
        ['Industry associations and cluster meetings', 'Trust in industrial clusters', 'Live demos on a real line, pilot offers'],
        ['Short video (YouTube, Instagram)', 'Show, not tell', '30-second voice demos in different languages'],
        ['Partner channels', 'Reach existing CRM and HRMS customers', 'Joint webinars and listings with integration partners'],
      ]], widths: [2.2, 2.4, 3.8], caption: 'Table 3. Channel plan' },
      'Content follows a simple rule: every asset shows a worker speaking and a system responding. Because 98 percent of Indian internet users already consume content in Indic languages and about one in five uses voice online [@iamai], demo clips are produced in several languages rather than subtitled from English.',
    ] },
    { h: 'Launch campaigns', body: [
      { list: [
        '**“Hi KamSathi” pilot campaign.** A free 30-day pilot on one production line. The pitch: one week to go live, and a before-and-after report on fault reporting time.',
        '**Voices of the floor.** Short films of real workers saying the same request in four languages, ending on the receipt. These show the core promise without narration.',
        '**Explore the control room.** Paid and organic posts that send plant and IT leaders straight into the portal\'s explore mode, where the sample plant does the selling.',
      ] },
    ] },
    { h: 'Metrics and targets', body: [
      'Targets are internal planning assumptions, not forecasts, and will be revised after the first pilots.',
      { table: [['Stage', 'Metric', 'First-quarter target'], [
        ['Awareness', 'Website visitors; demo film completion rate', '10,000 visitors; 35% completion'],
        ['Interest', 'Portal explore-mode sessions; guide visits', '600 sessions; 300 visits'],
        ['Intent', 'Qualified pilot requests (contact form)', '40 requests'],
        ['Activation', 'Pilots live on a line', '8 pilots'],
        ['Adoption', 'Weekly active workers per pilot; requests per worker', '60% of enrolled workers; 2 per week'],
        ['Conversion', 'Pilots converted to paid plans', '40%'],
      ]], widths: [1.6, 3.6, 2.6], caption: 'Table 4. Funnel metrics and internal targets' },
    ] },
    { h: 'Risks and mitigations', body: [
      { list: [
        '**Trust in AI on the floor.** Mitigated by confirm-before-write, receipts and a full audit trail, which we lead with in every demo.',
        '**Noisy environments.** Speech detection and gain are tuned for factory floors; demos are run on real lines, not in quiet rooms.',
        '**Language quality.** Each language answers in its own script; pilots begin in the plant\'s two main languages.',
        '**Long enterprise sales cycles.** The free pilot and explore mode shorten time to first value; partners carry larger accounts.',
      ] },
    ] },
    { h: 'Conclusion', body: [
      'The evidence points to a large, neglected audience for whom language and literacy, not willingness, are the barrier to workplace technology [@emcap2020, @census, @msIndia]. KamSathi\'s marketing therefore sells outcomes to buyers and simplicity to workers, proves both through hands-on trials, and measures success by pilots that go live and stay live.',
    ] },
  ],
};
