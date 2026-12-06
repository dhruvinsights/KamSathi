module.exports = {
  file: 'KamSathi - GTM Strategy.docx',
  series: 'KamSathi Working Paper Series · Vol. 1, No. 3 · December 2026',
  title: 'From One Production Line to Every Plant: A Go-To-Market Strategy for Voice-First Frontline Software in Indian Manufacturing',
  authors: 'Dhruv Chaturvedi and Kunal Gola',
  abstract: 'This paper presents KamSathi\'s go-to-market strategy for Indian manufacturing. Using official survey data, we size the immediate market from the 2,53,334 factories and roughly 1.85 crore persons engaged in India\'s organised factory sector, and estimate an annual addressable value of about ₹6,600 crore at our list price. We define the ideal customer profile, a four-tier pricing model from a free 30-day pilot to custom enterprise contracts, and a land-and-expand sales motion that starts on a single production line and grows plant by plant. We describe geographic focus on the five states that lead factory employment, partner channels through CRM and HRMS ecosystems, a three-phase launch plan with milestones, unit economics, the metrics that govern the plan, and the main risks. The strategy prioritises fast time to value: a plant can go live in about a week, and buyers can explore the full product before speaking to sales.',
  keywords: 'go-to-market, B2B SaaS, pricing, land and expand, Indian manufacturing, frontline workforce, market sizing, voice AI',
  sections: [
    { h: 'Introduction', body: [
      'KamSathi lets frontline workers report breakdowns, apply for leave, understand their pay and raise complaints by speaking in their own language, with every request confirmed and filed in the company\'s systems [@site]. The companion papers in this series cover marketing and architecture. This paper answers the commercial questions: which customers first, at what price, through which channels, in what order, and how we will know it is working.',
    ] },
    { h: 'Market sizing', body: [
      'We size the market bottom-up from official data rather than from analyst estimates. India\'s Annual Survey of Industries (ASI) 2022-23 counts 2,53,334 factories [@asiPib2] and 1,84,94,962 persons engaged, about 90 per operating factory [@asi]. Manufacturing accounts for 11.4 percent of India\'s workers [@plfs, @federal], and more than 7.3 crore enterprises are registered as MSMEs on the Udyam portals [@udyam], most of them micro-enterprises outside our initial focus.',
      { table: [['Layer', 'Definition', 'Size', 'Basis'], [
        ['Addressable workers (organised factories)', 'All persons engaged in ASI factories', '≈ 1.85 crore', '[@asi]'],
        ['Annual addressable value', 'Addressable workers × ₹299 × 12 months', '≈ ₹6,636 crore', 'Our list price applied to [@asi]'],
        ['Serviceable market, years 1 to 3', 'Factories in the five states that lead factory employment', 'Top five states by ASI employment', '[@asiPib]'],
        ['Three-year objective', '1% of addressable workers on paid plans', '≈ 1.85 lakh workers; ≈ ₹66 crore ARR', 'Internal target'],
      ]], widths: [2.2, 2.8, 1.8, 1.8], caption: 'Table 1. Market sizing (figures from ASI 2022-23; value and objective are our calculations)' },
      'Beyond India, the same product addresses part of the roughly 2.7 billion deskless workers worldwide [@emcap2020]; international expansion is outside the scope of this plan.',
    ] },
    { h: 'Ideal customer profile', body: [
      { list: [
        '**Industry:** discrete and process manufacturing with continuous lines: auto components, packaging, FMCG, pharmaceuticals, textiles.',
        '**Size:** 100 to 2,000 workers per plant; multi-shift operations where breakdown response time matters.',
        '**Workforce:** majority not comfortable with English, using Android phones.',
        '**Systems:** an existing CRM, ServiceNow or CMMS, and an HRMS or payroll system, or none (KamSathi works standalone).',
        '**Trigger events:** downtime targets, attrition in shop-floor roles, audits of grievance handling (a Grievance Redressal Committee is mandatory at 20 or more workers [@irc]), or a digital transformation programme.',
      ] },
      'Buyers are the plant head and HR head; the maintenance manager is the champion; IT signs off on integration and security.',
    ] },
    { h: 'Pricing and packaging', body: [
      { table: [['Plan', 'Price (excl. GST)', 'For', 'Includes'], [
        ['Pilot', 'Free for 30 days', 'One line, up to 25 workers', 'All voice features, 29 languages, supervisor portal, email support'],
        ['Factory', '₹299 per worker per month', '25 to 250 workers', 'Tickets, leave, salary, complaints, SOS, company documents, Google Workspace alerts and reports'],
        ['Growth', '₹249 per worker per month', '250+ workers', 'Salesforce, ServiceNow and HRMS connectors, single sign-on and roles, usage analytics, priority support'],
        ['Enterprise', 'Custom', 'Multi-plant groups and OEMs', 'Multiple plants and companies, private cloud or chosen region, 99.9% uptime SLA, dedicated success manager'],
      ]], widths: [1.3, 2, 1.9, 4], caption: 'Table 2. Pricing and packaging' },
      'Per-worker pricing aligns cost with value and is easy for a plant head to budget. Volume pricing (Growth) rewards plant-wide rollout. Payment is not taken in the product: interested companies submit a short form and our team contacts them, which suits B2B buying and keeps the mobile app outside app-store billing.',
      { sub: '4.1 Unit economics' },
      'Our internal cost model estimates cloud and AI running costs at about US$2.40 per active worker per month (internal estimate, to be validated in pilots). At list price this leaves a positive but modest gross margin at the Factory tier, which improves through three levers already designed: short conversations, per-tenant usage limits, and moving bulk traffic to committed-use cloud pricing.',
    ] },
    { h: 'Sales motion: land and expand', body: [
      { table: [['Stage', 'What happens', 'Typical duration', 'Exit criterion'], [
        ['Explore', 'Buyer explores the sample plant in the portal; watches the film', 'Same day', 'Contact form or demo request'],
        ['Discover', 'Call with plant head and HR; pick one line and two languages', '1 week', 'Pilot agreed'],
        ['Pilot', 'Go live on one line: workers enrolled, documents loaded, supervisors trained', '30 days', 'Fault reporting time and adoption measured'],
        ['Land', 'Paid Factory plan for the pilot line or plant', '2 to 4 weeks', 'Signed order'],
        ['Expand', 'More lines, shifts and plants; connectors to CRM and HRMS', 'Quarterly', 'Plant-wide rollout'],
      ]], widths: [1.2, 3.8, 1.6, 2.2], caption: 'Table 3. Sales stages' },
      'The pilot is designed to prove a number the plant head already tracks. Because KamSathi timestamps every report and every status change, the pilot report compares fault-to-ticket and ticket-to-response times before and after.',
    ] },
    { h: 'Channels and geography', body: [
      'Field effort concentrates first on the states with the most factory employment, Tamil Nadu, Maharashtra, Gujarat, Uttar Pradesh and Karnataka [@asiPib], starting from the Pune industrial belt where the team is based.',
      { list: [
        '**Direct:** founder-led sales to plant heads in industrial clusters, supported by live demos on real lines.',
        '**Product-led:** the portal\'s explore mode, the public KamSathi guide and the downloadable Android app let buyers and workers try the product without a sales call.',
        '**Partners:** system integrators for Salesforce and ServiceNow, HRMS and payroll vendors, and industrial associations.',
        '**Cloud ecosystem:** listing with Google Cloud partner programmes once the enterprise tier is generally available.',
      ] },
    ] },
    { h: 'Launch plan', body: [
      { table: [['Phase', 'Timing', 'Goals', 'Milestones'], [
        ['1. Prove', 'Months 0 to 3', 'Show measurable value in real plants', '8 pilots live; 3 paid conversions; published pilot results'],
        ['2. Repeat', 'Months 3 to 9', 'Make the sale repeatable in two clusters', '25 paying plants; partner programme with 2 integrators; Play Store listing'],
        ['3. Scale', 'Months 9 to 24', 'Plant-wide and multi-plant rollouts', 'Enterprise tier with SLA; 1 lakh workers on paid plans; multi-region deployment'],
      ]], widths: [1.2, 1.4, 2.6, 3.6], caption: 'Table 4. Launch phases and milestones (internal targets)' },
    ] },
    { h: 'Metrics', body: [
      { list: [
        '**Pipeline:** explore-mode sessions, qualified pilot requests, pilots started.',
        '**Activation:** share of enrolled workers active weekly; requests per worker per week.',
        '**Value:** median fault-to-ticket time; ticket response time; HR walk-in queries avoided.',
        '**Revenue:** pilot-to-paid conversion, net revenue retention by plant, average workers per account.',
        '**Health:** voice session success rate, confirmation rate, CRM synchronisation success.',
      ] },
    ] },
    { h: 'Risks and mitigations', body: [
      { table: [['Risk', 'Mitigation'], [
        ['Long enterprise sales cycles', 'Free pilot and explore mode shorten time to value; partners carry large accounts'],
        ['AI running cost', 'Short conversations, usage limits per tenant, committed-use pricing'],
        ['Worker trust and adoption', 'Confirm-before-write, receipts, native-language tour, supervisor visibility'],
        ['Noisy and multilingual environments', 'Noise-aware audio pipeline; start each plant with its two main languages'],
        ['Data protection concerns', 'No stored audio, server-side anonymity for complaints, audit trail, regional hosting'],
        ['Competition from horizontal frontline apps', 'Voice-first, Indic-first, confirmed actions in existing systems'],
      ]], widths: [3, 5.4], caption: 'Table 5. Risks and mitigations' },
    ] },
    { h: 'Conclusion', body: [
      'The Indian factory sector offers a large, well-measured starting market [@asi, @asiPib2] in which language, not willingness, keeps workers out of workplace software [@census, @msIndia]. KamSathi\'s strategy is to remove friction at every step of buying, as it does at every step of using: explore without an account, pilot for free on one line, prove a number the plant head already tracks, then expand plant by plant.',
    ] },
  ],
};
