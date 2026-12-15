import type { Database } from '@/db/database.types'

type OrgInsert = Database['public']['Tables']['orgs']['Insert']

// The curated org pages, keyed by slug. `bun scripts/seed-orgs.ts` upserts these into public.orgs, writing
// only the fields given here: anything edited by hand in the database and not listed below is left alone.
// Cause and focus come from the lists in utils/org-directory.ts.
// Legal fields were checked on 2026-10-07 against the IRS record (via ProPublica), Companies House, or the org's
// own donate page, and are left out where that didn't settle it: Longview has a UK company and a US 501(c)(3)
// with neither named as primary; Humans First has no record we could tie to it. The state of incorporation
// isn't in those sources, so us_state is unset throughout. Mox runs inside Manifund's own entity. BlueDot has
// a UK company and a US 501(c)(3) with neither named as primary; the IRS has a "Kairos AI Project Inc" that
// nothing on Kairos's site ties to it.
// ControlAI is the UK company limited by guarantee (Companies House 15088415); a US 501(c)(4) is reported
// elsewhere but we found no IRS record of it.
// donation_url is the org's own donation page, or the every.org page its site links to; unset where the site
// links to neither.
export const ORGS: (OrgInsert & { slug: string; name: string })[] = [
  {
    slug: 'metr',
    cause: 'AI safety',
    focus: ['Evals'],
    legal_structure: '501c3',
    legal_name: 'Model Evaluation and Threat Research, Inc.',
    ein: '991219864',
    country: 'US',
    name: 'METR',
    website: 'https://metr.org',
    summary:
      'Builds and runs evaluations that measure whether frontier AI systems can carry out long, autonomous tasks.',
    city: 'Berkeley, CA',
    founded_year: 2022,
    donation_url: 'https://metr.org/donate',
    trace_slug: 'model-evaluation-and-threat-research',
  },
  {
    slug: 'longview',
    cause: 'Philanthropy',
    focus: ['Grantmaking'],
    name: 'Longview',
    website: 'https://www.longview.org',
    summary:
      'Advises major donors and runs funds for reducing risks from AI, nuclear weapons and pandemics.',
    city: 'London',
    founded_year: 2018,
    trace_slug: 'longview-philanthropy',
  },
  {
    slug: 'epoch',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Epoch Artificial Intelligence, Inc.',
    ein: '994050541',
    country: 'US',
    name: 'Epoch',
    website: 'https://epoch.ai',
    summary:
      'Researches the trajectory of AI: compute, training data, benchmarks and economic impact.',
    founded_year: 2022,
    donation_url: 'https://epoch.ai/about/donate',
    trace_slug: 'epoch-ai',
  },
  {
    slug: 'mats',
    cause: 'AI safety',
    focus: ['Field-building'],
    legal_structure: '501c3',
    legal_name: 'MATS Research Inc',
    ein: '990648563',
    country: 'US',
    name: 'MATS',
    website: 'https://www.matsprogram.org',
    summary: 'A research and training program pairing emerging AI safety researchers with mentors.',
    city: 'Berkeley, CA',
    founded_year: 2021,
    trace_slug: 'mats-research',
  },
  {
    slug: 'cais',
    cause: 'AI safety',
    focus: ['Research', 'Field-building'],
    legal_structure: '501c3',
    legal_name: 'Center for Artificial Intelligence Safety Inc',
    ein: '881751310',
    country: 'US',
    name: 'Center for AI Safety',
    website: 'https://safe.ai',
    summary: 'Research, field-building and advocacy to reduce societal-scale risks from AI.',
    city: 'San Francisco, CA',
    founded_year: 2022,
    donation_url: 'https://safe.ai/donate',
    trace_slug: 'center-for-ai-safety',
  },
  {
    slug: '1day-sooner',
    cause: 'Biosecurity & health',
    focus: ['Policy & advocacy', 'Global health'],
    legal_structure: '501c3',
    legal_name: '1Day Sooner Inc',
    ein: '851103820',
    country: 'US',
    name: '1Day Sooner',
    website: 'https://www.1daysooner.org',
    summary:
      'Advocates for challenge-trial volunteers and for faster development of vaccines and treatments.',
    founded_year: 2020,
    trace_slug: '1day-sooner',
  },
  {
    slug: 'humans-first',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    name: 'Humans First',
    trace_slug: 'humans-first',
    hidden: true,
  },
  {
    slug: 'govai',
    cause: 'AI safety',
    focus: ['Research', 'Field-building'],
    legal_structure: '501c3',
    legal_name: 'Centre for the Governance of AI, Inc.',
    ein: '994000294',
    country: 'US',
    name: 'GovAI',
    website: 'https://www.governance.ai',
    summary:
      'Researches how to govern advanced AI, advises governments and labs, and trains people for AI governance careers.',
    city: 'London',
    founded_year: 2016,
    donation_url: 'https://www.every.org/govai#/donate',
    trace_slug: 'centre-for-the-governance-of-ai',
  },
  {
    slug: 'far-ai',
    cause: 'AI safety',
    focus: ['Research', 'Field-building'],
    legal_structure: '501c3',
    legal_name: 'FAR AI Inc',
    ein: '920692207',
    country: 'US',
    name: 'FAR AI',
    website: 'https://far.ai',
    summary:
      'Does technical AI safety research, and runs workshops and a coworking space for the field.',
    city: 'Berkeley, CA',
    founded_year: 2022,
    donation_url: 'https://far.ai/donate',
    trace_slug: 'far-ai',
  },
  {
    slug: 'miri',
    cause: 'AI safety',
    focus: ['Policy & advocacy', 'Research'],
    legal_structure: '501c3',
    legal_name: 'Machine Intelligence Research Institute Inc',
    ein: '582565917',
    country: 'US',
    name: 'MIRI',
    website: 'https://intelligence.org',
    summary:
      'Warns policymakers and the public about the danger of superhuman AI, and researches how to govern it.',
    city: 'Berkeley, CA',
    founded_year: 2000,
    donation_url: 'https://intelligence.org/donate/',
    trace_slug: 'machine-intelligence-research-institute',
    about: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'The Machine Intelligence Research Institute (MIRI) works to prevent human extinction from artificial superintelligence. Its position is that nobody knows how to build such systems safely, and that frontier AI development should stop, by international agreement, until that changes. Its communications team makes that case to policymakers and the public, most visibly through "If Anyone Builds It, Everyone Dies" (2025), a New York Times bestseller by Eliezer Yudkowsky and Nate Soares. Its Technical Governance Team researches how a halt could work in practice, such as monitoring the chips used to train AI, and has published a draft international agreement.',
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'MIRI was founded in 2000 as the Singularity Institute for Artificial Intelligence by Eliezer Yudkowsky, Brian Atkins and Sabine Atkins, and took its current name in 2013. For most of its history it did technical research on AI alignment, which it was among the first to work on. From 2020 its leadership grew pessimistic that this research would succeed in time, and in 2023 it shifted most of its effort to communications and governance. Malo Bourgon is CEO and Nate Soares is president. It spends about $7M a year; its 2025 fundraiser brought in $1.8M in donations and a $1.6M match from the Survival and Flourishing Fund.',
            },
          ],
        },
      ],
    },
    sources: [
      'https://intelligence.org/about/',
      'https://intelligence.org/2025/12/01/miris-2025-fundraiser/',
      'https://projects.propublica.org/nonprofits/organizations/582565917',
    ],
  },
  // Legal name and EIN are from the footnote on miriaction.org (2026-12-15); the IRS data ProPublica shows
  // doesn't have it yet. Its site has no donation page. Executive director and headcount are from the team.
  {
    slug: 'miri-action',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    legal_structure: '501c4',
    legal_name: 'Machine Intelligence Research Institute Action Fund',
    ein: '433077759',
    country: 'US',
    name: 'MIRI Action',
    website: 'https://miriaction.org',
    summary:
      'Works with both parties to pass federal AI safety legislation, and with executive branch agencies to put security measures in place.',
    city: 'Washington, DC',
    founded_year: 2026,
    trace_slug: 'miri-action',
    about: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'MIRI Action is a 501(c)(4) created by the Machine Intelligence Research Institute (MIRI) to advance policy that protects humanity from the dangers of artificial superintelligence. Its goal is to work with both parties to pass major, effective federal AI safety legislation, and with executive branch agencies to implement effective security measures. Donations to it are not tax-deductible.',
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Zac Hill is its executive director, and it has a staff of 10.',
            },
          ],
        },
      ],
    },
    sources: ['https://miriaction.org/'],
  },
  {
    slug: 'controlai',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    legal_structure: 'non_us',
    legal_name: 'ControlAI',
    country: 'GB',
    name: 'ControlAI',
    website: 'https://controlai.org',
    summary:
      'Campaigns for governments to ban the development of superintelligent AI, briefing lawmakers in the UK, US and elsewhere.',
    city: 'London',
    founded_year: 2023,
    trace_slug: 'controlai',
    about: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'ControlAI is a nonprofit campaign working to prevent human extinction from superintelligent AI by getting governments to prohibit its development. It briefs lawmakers directly, and says it has met over 400 across the US, UK, Canada and Germany, including more than 200 US congressional offices. It also runs public campaigns: it says over 150,000 supporters have sent more than 200,000 messages to their representatives. Its policy paper "A Narrow Path" sets out how countries could keep superintelligence from being built.',
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Its main campaign is in the UK. Its Artificial Superintelligence Security Bill, which would ban superintelligent AI at home and set an international policy, was introduced in the House of Commons as a Ten-Minute Rule Bill in September 2026, and more than 85 MPs and peers have called on the Prime Minister to adopt it. ControlAI was founded in London in 2023 by Andrea Miotti, its CEO, who previously worked at the AI safety startup Conjecture. Conjecture co-founder Connor Leahy is its US executive director.',
            },
          ],
        },
      ],
    },
    sources: [
      'https://controlai.org/about',
      'https://controlai.org/our-work-in-uk',
      'https://find-and-update.company-information.service.gov.uk/company/15088415',
    ],
  },
  {
    slug: 'iaps',
    cause: 'AI safety',
    focus: ['Policy & advocacy', 'Research'],
    legal_structure: '501c3',
    legal_name: 'Institute for AI Policy and Strategy Inc',
    ein: '320839313',
    country: 'US',
    name: 'IAPS',
    website: 'https://www.iaps.ai',
    summary:
      'A think tank researching policy for advanced AI, with a fellowship for people entering the field.',
    founded_year: 2023,
    trace_slug: 'institute-for-ai-policy-and-strategy',
  },
  {
    slug: 'kairos',
    cause: 'AI safety',
    focus: ['Field-building'],
    name: 'Kairos',
    website: 'https://kairos-project.org',
    summary:
      'Runs programs that bring people into AI safety: SPAR research mentorship, and Pathfinder for university groups.',
    founded_year: 2024,
    trace_slug: 'kairos',
  },
  {
    slug: 'bluedot',
    cause: 'AI safety',
    focus: ['Field-building'],
    name: 'BlueDot Impact',
    website: 'https://bluedot.org',
    summary:
      'Runs courses on AI safety, AI governance and biosecurity, and helps graduates into work on them.',
    founded_year: 2022,
    donation_url: 'https://bluedot.org/donate',
    trace_slug: 'bluedot-impact',
  },
  {
    slug: 'constellation',
    cause: 'AI safety',
    focus: ['Infrastructure', 'Field-building'],
    legal_structure: '501c3',
    legal_name: 'Constellation Institute Inc',
    ein: '932465256',
    country: 'US',
    name: 'Constellation',
    website: 'https://www.constellation.org',
    summary:
      'Runs a research center in Berkeley for people working on AI safety, with fellowships and an incubator.',
    city: 'Berkeley, CA',
    trace_slug: 'constellation',
  },
  {
    slug: 'arc',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Alignment Research Center',
    ein: '863605182',
    country: 'US',
    name: 'Alignment Research Center',
    website: 'https://www.alignment.org',
    summary:
      'Theoretical research on aligning future machine learning systems with human interests.',
    city: 'Berkeley, CA',
    founded_year: 2021,
    donation_url: 'https://www.alignment.org/donate/',
    trace_slug: 'alignment-research-center',
  },
  {
    slug: 'redwood',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Redwood Research Group Inc',
    ein: '871702255',
    country: 'US',
    name: 'Redwood',
    website: 'https://www.redwoodresearch.org',
    summary:
      'Researches how to stay safe from AI systems that might act against their developers, known as AI control.',
    city: 'Berkeley, CA',
    founded_year: 2021,
    trace_slug: 'redwood-research',
  },
  {
    slug: 'palisade',
    cause: 'AI safety',
    focus: ['Research', 'Policy & advocacy'],
    legal_structure: '501c3',
    legal_name: 'Palisade Research Inc',
    ein: '931591014',
    country: 'US',
    name: 'Palisade',
    website: 'https://palisaderesearch.org',
    summary:
      'Studies what the latest AI systems can do and how they behave, and shows the results to policymakers and the public.',
    founded_year: 2023,
    donation_url: 'https://palisaderesearch.org/donate',
    trace_slug: 'palisade-research',
  },
  {
    slug: 'sage',
    cause: 'AI safety',
    focus: ['Infrastructure'],
    legal_structure: '501c3',
    legal_name: 'Sage Future Inc',
    ein: '881886544',
    country: 'US',
    name: 'Sage',
    website: 'https://sage-future.org',
    summary:
      'Builds interactive explainers and demos of AI (AI Digest, the AI Village) and forecasting tools like Fatebook.',
    donation_url: 'https://www.every.org/sage-future#/donate',
    trace_slug: 'sage',
  },
  {
    slug: 'aifp',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'AI Futures Project Inc',
    ein: '994320292',
    country: 'US',
    name: 'AI Futures Project',
    website: 'https://www.aifutures.org',
    summary: 'A small research group forecasting the future of AI; the authors of AI 2027.',
    city: 'Berkeley, CA',
    founded_year: 2024,
    donation_url: 'https://www.every.org/ai-futures-project',
    trace_slug: 'ai-futures-project',
  },
  // Already in the table with their own summary and about text: only the links to Trace are added.
  {
    slug: 'lightcone',
    cause: 'AI safety',
    focus: ['Infrastructure'],
    legal_structure: '501c3',
    legal_name: 'Lightcone Infrastructure Inc',
    ein: '920861538',
    country: 'US',
    name: 'Lightcone',
    city: 'Berkeley, CA',
    trace_slug: 'lightcone-infrastructure',
  },
  // Trace has four rows for Forethought; this is the one with most of its grants until they're merged there.
  {
    slug: 'forethought',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: 'non_us',
    legal_name: 'Forethought Research',
    country: 'GB',
    name: 'Forethought',
    trace_slug: 'forethought',
  },
  {
    slug: 'mox',
    cause: 'AI safety',
    focus: ['Infrastructure'],
    legal_structure: 'fiscally_sponsored',
    legal_name: 'Manifold for Charity Inc.',
    ein: '883668801',
    country: 'US',
    name: 'Mox',
    city: 'San Francisco, CA',
    trace_slug: 'mox',
  },
  {
    slug: 'tarbell',
    cause: 'AI safety',
    focus: ['Field-building'],
    legal_structure: '501c3',
    legal_name: 'Tarbell Center for AI Journalism Inc',
    ein: '333721895',
    country: 'US',
    name: 'Tarbell',
    trace_slug: 'tarbell-center-for-ai-journalism',
    hidden: true,
  },
  {
    slug: 'transluce',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Clarity AI Research Inc.',
    ein: '993262331',
    country: 'US',
    name: 'Transluce',
    trace_slug: 'transluce',
  },
  // Foundation for Secure AI and Secure AI Project are sister orgs (a 501(c)(3) and a 501(c)(4)) with an entry
  // each. Legal fields are from secureaiproject.org/donate (2026-11-25); the Foundation is too new for the IRS
  // data ProPublica shows. Both accept donations only from US citizens and permanent residents.
  {
    slug: 'foundation-for-secure-ai',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    legal_structure: '501c3',
    legal_name: 'Foundation for Secure AI',
    ein: '393470913',
    country: 'US',
    name: 'Foundation for Secure AI',
    website: 'https://secureaiproject.org',
    summary:
      'The 501(c)(3) sister of Secure AI Project (a 501(c)(4)), which advocates for policies that reduce the risk of severe harm from advanced AI.',
    city: 'San Francisco, CA',
    donation_url: 'https://donorbox.org/foundation-for-secure-ai',
    trace_slug: 'foundation-for-secure-ai',
    // Secure AI Project's shield mark (the Foundation has no logo of its own): their wordmark SVG with the text
    // removed, in their favicon's color, since the wordmark is near-white and tiny in a square tile.
    logo_url: '/org-logos/secure-ai-project.svg',
    about: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Foundation for Secure AI is the 501(c)(3) sister organization of Secure AI Project, a 501(c)(4). They are separate legal entities: donations to Foundation for Secure AI are tax-deductible, while donations to Secure AI Project are not. Both accept donations only from US citizens and permanent residents.',
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: "Secure AI Project develops and advocates for policies that reduce the risk of severe harm from advanced AI, and for public accountability in how it is governed. Major AI developers have voluntarily agreed to publish safety and security protocols for severe risks, and in part through Secure AI Project's work, California, Illinois and New York now require it. These are transparency laws: companies still decide for themselves how to respond if their systems show dangerous capabilities. No law yet requires a third party to assess whether an AI company's work endangers the public, or gives a government agency the power to intervene, and Secure AI Project is asking state legislatures and Congress to take those steps.",
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Secure AI Project was established in December 2024 in San Francisco. It was co-founded by Nick Beckstead, its CEO, and Thomas Woodside, its policy director. The About page lists a team of 19, most of them policy directors. It is funded by individual donors and nonprofit institutions, and accepts no corporate funding or money from foreign governments.',
            },
          ],
        },
      ],
    },
    sources: ['https://secureaiproject.org/donate/', 'https://secureaiproject.org/about/'],
  },
  {
    slug: 'secure-ai-project',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    legal_structure: '501c4',
    legal_name: 'Secure AI Project',
    ein: '332394289',
    country: 'US',
    name: 'Secure AI Project',
    website: 'https://secureaiproject.org',
    summary:
      'Develops and advocates for policies that reduce the risk of severe harm from advanced AI, pushing for accountability beyond transparency laws.',
    city: 'San Francisco, CA',
    founded_year: 2024,
    donation_url: 'https://donorbox.org/secure-ai-project-general-donations',
    trace_slug: 'secure-ai-project',
    logo_url: '/org-logos/secure-ai-project.svg',
    about: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Secure AI Project is a 501(c)(4) AI policy organization. Donations to it are not tax-deductible; its sister 501(c)(3), Foundation for Secure AI, takes tax-deductible gifts. Both accept donations only from US citizens and permanent residents.',
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: "Secure AI Project develops and advocates for policies that reduce the risk of severe harm from advanced AI, and for public accountability in how it is governed. Major AI developers have voluntarily agreed to publish safety and security protocols for severe risks, and in part through Secure AI Project's work, California, Illinois and New York now require it. These are transparency laws: companies still decide for themselves how to respond if their systems show dangerous capabilities. No law yet requires a third party to assess whether an AI company's work endangers the public, or gives a government agency the power to intervene, and Secure AI Project is asking state legislatures and Congress to take those steps.",
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Secure AI Project was established in December 2024 in San Francisco. It was co-founded by Nick Beckstead, its CEO, and Thomas Woodside, its policy director. The About page lists a team of 19, most of them policy directors. It is funded by individual donors and nonprofit institutions, and accepts no corporate funding or money from foreign governments.',
            },
          ],
        },
      ],
    },
    sources: ['https://secureaiproject.org/about/', 'https://secureaiproject.org/donate/'],
  },
  // Added 2026-12-01. Legal fields checked that day against ProPublica, the Charity Commission, or the org's own
  // site; left out where that didn't settle it: Encode has Encode AI Corporation and a 501(c)(3), Encode Research
  // Foundation (EIN 333199430), with no donate page saying which takes gifts; ACS Research isn't its own entity
  // (it sits in Charles University and is supported by Epistea); Nightingale's own site doesn't state one.
  // Cities are where the org says it's based, not a registered mailing address.
  {
    slug: 'anima-labs',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Anima Labs Inc',
    ein: '392253103',
    country: 'US',
    name: 'Anima Labs',
    website: 'https://animalabs.ai',
    summary:
      'Studies the minds of AI systems and how humans and AIs can cooperate and live well together.',
    city: 'San Francisco, CA',
    founded_year: 2025,
    trace_slug: 'anima-labs',
    sources: ['https://animalabs.ai/about/story/'],
  },
  {
    slug: 'encode',
    cause: 'AI safety',
    focus: ['Policy & advocacy', 'Field-building'],
    name: 'Encode',
    website: 'https://encodeai.org',
    summary:
      'Mobilizes young people to push US lawmakers toward AI policy that serves the public, including California’s SB 1047 and SB 53.',
    city: 'Washington, DC',
    founded_year: 2020,
    trace_slug: 'encode',
  },
  // Nightingale Collective (confirmed by the team, 2026-12-01).
  {
    slug: 'nightingale',
    cause: 'AI safety',
    focus: ['Research', 'Policy & advocacy'],
    name: 'Nightingale',
    website: 'https://nightingalecollective.org',
    summary:
      'Tracks and reports on incidents involving rogue AI agents, and builds the capacity to respond to AI emergencies.',
    trace_slug: 'nightingale',
  },
  {
    slug: 'sparrow',
    cause: 'AI safety',
    focus: ['Infrastructure', 'Field-building'],
    legal_structure: 'fiscally_sponsored',
    legal_name: 'Atlas Computing Institute',
    ein: '934030320',
    country: 'US',
    name: 'Sparrow',
    website: 'https://sparrowdc.org',
    summary:
      'Building a venue and community in Washington, DC, like Berkeley’s Lighthaven, for people working on AI and AI policy.',
    city: 'Washington, DC',
    donation_url: 'https://www.zeffy.com/donation-form/donate-to-sparrow-infrastructure',
    trace_slug: 'sparrow-infrastructure',
  },
  // 80,000 Hours spun out of Effective Ventures in 2025 into two UK charities; the Foundation is the one that
  // takes donations. No US entity.
  {
    slug: '80k',
    cause: 'AI safety',
    focus: ['Field-building', 'Research'],
    legal_structure: 'non_us',
    legal_name: '80,000 Hours Foundation',
    country: 'GB',
    name: '80,000 Hours',
    website: 'https://80000hours.org',
    summary:
      'Researches and advises on careers that do the most good, with a focus on reducing risks from advanced AI.',
    city: 'London',
    founded_year: 2011,
    donation_url: 'https://80000hours.org/support-us/donate/',
    trace_slug: '80-000-hours',
  },
  {
    slug: 'acs-research',
    cause: 'AI safety',
    focus: ['Research'],
    name: 'ACS Research',
    website: 'https://acsresearch.org',
    summary:
      'Researches how to keep systems of interacting humans and advanced AIs safe and aligned with human values.',
    city: 'Prague',
    founded_year: 2022,
    trace_slug: 'alignment-of-complex-systems-research-group',
  },
  {
    slug: 'sentinel',
    cause: 'AI safety',
    focus: ['Research'],
    legal_structure: '501c3',
    legal_name: 'Sentinel Research',
    ein: '331519495',
    country: 'US',
    name: 'Sentinel',
    website: 'https://sentinel-team.org',
    summary:
      'Forecasts global catastrophes and publishes a weekly briefing on risks from AI, geopolitics, bio and cyber.',
    trace_slug: 'sentinel',
  },
  {
    slug: 'evitable',
    cause: 'AI safety',
    focus: ['Policy & advocacy'],
    legal_structure: 'fiscally_sponsored',
    legal_name: 'Anti Entropy',
    ein: '880967420',
    country: 'US',
    name: 'Evitable',
    website: 'https://evitable.com',
    summary:
      'Campaigns publicly to expose the risks of AI and stop the race to build ever more powerful systems.',
    donation_url: 'https://www.every.org/evitable',
    trace_slug: 'evitable',
  },
  {
    slug: 'humans-in-control',
    cause: 'AI safety',
    focus: ['Policy & advocacy', 'Field-building'],
    legal_structure: '501c3',
    legal_name: 'Humans In Control Incorporated',
    ein: '932600745',
    country: 'US',
    name: 'Humans in Control',
    website: 'https://humansincontrol.org',
    summary:
      'Organizes grassroots campaigns and student chapters to push for safety rules on frontier AI.',
    donation_url: 'https://humansincontrol.org/donate/',
    trace_slug: 'humans-in-control',
  },
]

// Each org's own projects on Manifund, by project slug: what the org itself raised or is raising for. Projects
// that only mention an org (a MATS scholar's compute grant, an event held at Lighthaven) aren't the org's.
// The org page lists these, and offers donating to the oldest one still open.
export const ORG_PROJECTS: Record<string, string[]> = {
  '1day-sooner': ['create-a-special'],
  '80k': ['80000-hours'],
  evitable: ['evitable-a-new-public-facing-ai-risk-nonprofit-a1ll15pvkcb'],
  sentinel: ['fund-sentinel-for-q4-2024'],
  aifp: ['ai-forecasting-and-policy-research-by-the-ai-2027-team'],
  cais: ['ai-safety--society'],
  epoch: [
    'pilot-for-new-benchmark-by-epoch-ai',
    'investigating-and-informing-the-public-about-the-trajectory-of-ai',
  ],
  forethought: ['forethought'],
  iaps: ['ai-policy-work--iaps'],
  lightcone: ['lightcone-infrastructure'],
  mats: ['mats-funding'],
  mox: ['mox-2026-fundraiser', 'mox-a-coworking--events-space-in-sf'],
  sage: ['ai-digest', 'fatebook-and-quantified-intuitions'],
  tarbell: ['tarbell-center-for-ai-journalism'],
  transluce: ['transluce-fund-scalable-democratic-oversight-of-ai'],
}
