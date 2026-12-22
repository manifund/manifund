import 'server-only'
import Link from 'next/link'
import React from 'react'

export const metadata = {
  title: 'AI Safety Funder Bulletin',
  description: 'A digest of funders in the AI safety space.',
}

const LAST_UPDATED = 'December 15, 2026'

const LINK = 'text-orange-600 underline decoration-orange-500 decoration-dotted underline-offset-2'

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={LINK} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  )
}

type Cell = { v: string; n?: number }

type Row = {
  name: string
  href?: string
  donated2025: Cell
  grants2025: Cell
  expected2026: Cell
  fte: string
  generalApps: boolean
  openRfps: boolean
  donations: boolean
}

const AT_A_GLANCE: Row[] = [
  {
    name: 'Coefficient Giving',
    href: 'https://coefficientgiving.org/',
    donated2025: { v: '$447M', n: 1 },
    grants2025: { v: '231', n: 2 },
    expected2026: { v: '$1B', n: 3 },
    fte: '75',
    generalApps: false,
    openRfps: true,
    donations: true,
  },
  {
    name: 'OpenAI Foundation',
    href: 'https://openaifoundation.org/',
    donated2025: { v: '$0' },
    grants2025: { v: '0' },
    expected2026: { v: '$250M', n: 4 },
    fte: '3',
    generalApps: false,
    openRfps: false,
    donations: false,
  },
  {
    name: 'Longview Philanthropy',
    href: 'https://www.longview.org/',
    donated2025: { v: '$60M', n: 5 },
    grants2025: { v: '—' },
    expected2026: { v: '$200M', n: 6 },
    fte: '19',
    generalApps: false,
    openRfps: false,
    donations: true,
  },
  {
    name: 'Macroscopic',
    href: 'https://macroscopic.org/',
    donated2025: { v: '$30M', n: 7 },
    grants2025: { v: '—' },
    expected2026: { v: '$100M', n: 8 },
    fte: '11',
    generalApps: false,
    openRfps: false,
    donations: false,
  },
  {
    name: 'Astralis Foundation',
    href: 'https://astralisfoundation.org/',
    donated2025: { v: '—' },
    grants2025: { v: '—' },
    expected2026: { v: '$100M', n: 9 },
    fte: '14',
    generalApps: false,
    openRfps: false,
    donations: true,
  },
  {
    name: 'SFF',
    href: 'https://survivalandflourishing.fund/',
    donated2025: { v: '$35M', n: 10 },
    grants2025: { v: '88', n: 11 },
    expected2026: { v: '$64M', n: 12 },
    fte: '10',
    generalApps: true,
    openRfps: true,
    donations: false,
  },
  {
    name: 'Lightcone Commons',
    href: 'https://www.lightconecommons.com/',
    donated2025: { v: '$0' },
    grants2025: { v: '0' },
    expected2026: { v: '$45.1M', n: 13 },
    fte: '2',
    generalApps: true,
    openRfps: false,
    donations: true,
  },
  {
    name: 'AISTOF',
    donated2025: { v: '~$15M', n: 14 },
    grants2025: { v: '—' },
    expected2026: { v: '$40M', n: 15 },
    fte: '1',
    generalApps: false,
    openRfps: false,
    donations: false,
  },
  {
    name: 'Schmidt Sciences',
    href: 'https://www.schmidtsciences.org/',
    donated2025: { v: '$10M', n: 16 },
    grants2025: { v: '27', n: 17 },
    expected2026: { v: '$20M', n: 18 },
    fte: '2',
    generalApps: false,
    openRfps: false,
    donations: false,
  },
  {
    name: 'BlueDot Impact',
    href: 'https://bluedot.org/',
    donated2025: { v: '$0.2M', n: 19 },
    grants2025: { v: '33', n: 19 },
    expected2026: { v: '$13M', n: 20 },
    fte: '3',
    generalApps: true,
    openRfps: false,
    donations: true,
  },
  {
    name: 'GTR AI Safety Fund',
    href: 'https://www.gtr-foundation.org/gtr-ai-safety-fund',
    donated2025: { v: '—' },
    grants2025: { v: '—' },
    expected2026: { v: '~$10M', n: 21 },
    fte: '2',
    generalApps: false,
    openRfps: false,
    donations: true,
  },
  {
    name: 'Manifund',
    href: 'https://manifund.org/',
    donated2025: { v: '$6M', n: 22 },
    grants2025: { v: '144', n: 23 },
    expected2026: { v: '$8M', n: 24 },
    fte: '2',
    generalApps: true,
    openRfps: false,
    donations: true,
  },
  {
    name: 'Transformative AI Fund (formerly LTFF)',
    href: 'https://funds.effectivealtruism.org/funds/transformative-ai',
    donated2025: { v: '$1.2M', n: 25 },
    grants2025: { v: '20', n: 25 },
    expected2026: { v: '$4M', n: 26 },
    fte: '1',
    generalApps: true,
    openRfps: false,
    donations: true,
  },
  {
    name: 'AI Risk Mitigation Fund',
    href: 'https://www.airiskfund.com/',
    donated2025: { v: '—', n: 27 },
    grants2025: { v: '—', n: 27 },
    expected2026: { v: '$2M', n: 27 },
    fte: '<3',
    generalApps: false,
    openRfps: false,
    donations: true,
  },
]

// Single source of truth for footnotes: `node` renders in the Notes list, `text`
// is the plain-text version shown in the hover tooltip on each superscript marker.
const NOTES: { node: React.ReactNode; text: string }[] = [
  {
    text: "Using the public grants lists on the fund pages under https://coefficientgiving.org/funds, read through Trace's copy of the index behind them (https://github.com/manifund/trace/blob/main/data/coefficient-grants.json), for the Navigating Transformative AI Fund ($362.1M in 2025) and the GCR Opportunities Fund ($85.0M), totalling $447.1M as of December 22, 2026. Past grants get revised as well as added: in November 2026 their 2025 Redwood Research grant went from $36.6M to $72.9M. I don't know what the total of nonpublic AIS grants was; their 2025 letter from the CEO says they directed over $1B across all cause areas in 2025.",
    node: (
      <>
        Using the public grants lists on the fund pages under{' '}
        <A href="https://coefficientgiving.org/funds">https://coefficientgiving.org/funds</A>, read
        through{' '}
        <A href="https://github.com/manifund/trace/blob/main/data/coefficient-grants.json">
          Trace&apos;s copy
        </A>{' '}
        of the index behind them, for the Navigating Transformative AI Fund ($362.1M in 2025) and
        the GCR Opportunities Fund ($85.0M), totalling $447.1M as of December 22, 2026. Past grants
        get revised as well as added: in November 2026 their 2025 Redwood Research grant went from
        $36.6M to $72.9M. I don&apos;t know what the total of nonpublic AIS grants was; their{' '}
        <A href="https://coefficientgiving.org/research/2025-letter-from-the-ceo/">
          2025 letter from the CEO
        </A>{' '}
        says they directed over $1B across all cause areas in 2025.
      </>
    ),
  },
  {
    text: 'Filtering the grants list on each fund page under https://coefficientgiving.org/funds by year gives 188 grants in 2025 for the Navigating Transformative AI Fund and 43 for the GCR Opportunities Fund, as of December 22, 2026. These counts change as back-dated grants are published and duplicate listings merged.',
    node: (
      <>
        Filtering the grants list on each fund page under{' '}
        <A href="https://coefficientgiving.org/funds">https://coefficientgiving.org/funds</A> by
        year gives 188 grants in 2025 for the Navigating Transformative AI Fund and 43 for the GCR
        Opportunities Fund, as of December 22, 2026. These counts change as back-dated grants are
        published and duplicate listings merged.
      </>
    ),
  },
  {
    text: "Per Luke Muehlhauser's post.",
    node: (
      <>
        Per{' '}
        <A href="https://forum.effectivealtruism.org/posts/B6d8Wzk4gNzHsXvdi/ai-safety-is-extremely-bottlenecked-on-grantmakers">
          Luke Muehlhauser&apos;s post
        </A>
        .
      </>
    ),
  },
  {
    text: 'Estimate: as of June 2026 they said they were working to finalize more than $130M in grants through their AI resilience program, "to be shared publicly soon and with more to come," and planning to invest more than $1B across several programs over the next year. The Foundation has still not published an AI resilience grantee list. Inside Philanthropy reported on September 29, 2026 that the Foundation had announced seven commitments totalling $815M across all programs and had "disbursed nearly $200 million" in grants, with over $750M in grant agreements approved; it notes the $1B one-year goal counts approved grant agreements rather than cash disbursed.',
    node: (
      <>
        Estimate: as of June 2026 they{' '}
        <A href="https://openaifoundation.org/news/resilience-in-the-age-of-ai">said</A>
        &nbsp;they were working to finalize more than $130M in grants through their AI resilience
        program, &ldquo;to be shared publicly soon and with more to come,&rdquo; and planning to
        invest more than $1B across several programs over the next year. The Foundation has still
        not published an AI resilience grantee list.{' '}
        <A href="https://www.insidephilanthropy.com/home/the-openai-foundation-pledged-1-billion-in-a-year-hows-that-going-six-months-in">
          Inside Philanthropy
        </A>{' '}
        reported on September 29, 2026 that the Foundation had announced seven commitments totalling
        $815M across all programs and had &ldquo;disbursed nearly $200 million&rdquo; in grants,
        with over $750M in grant agreements approved; it notes the $1B one-year goal counts approved
        grant agreements rather than cash disbursed.
      </>
    ),
  },
  {
    text: 'Per this post from a Longview team member, they directed over $60M in 2025, more than 2x their 2024 figure. Their August 2026 COO job posting said "We directed over $75 million to high-impact organizations in 2025, and expect 2026 will be substantially bigger," but that figure covers all of Longview\'s giving rather than AI safety specifically. That posting has since been delisted and its URL now redirects to their careers page.',
    node: (
      <>
        Per{' '}
        <A href="https://forum.effectivealtruism.org/posts/aX8xLjCLd4LMDpTYL/longview-is-hiring-what-longview-is-like-from-my-perspective">
          this post from a Longview team member
        </A>
        , they directed over $60M in 2025, more than 2x their 2024 figure. Their August 2026 COO job
        posting said &ldquo;We directed over $75 million to high-impact organizations in 2025, and
        expect 2026 will be substantially bigger,&rdquo; but that figure covers all of
        Longview&apos;s giving rather than AI safety specifically. That posting has since been
        delisted and its URL now redirects to their{' '}
        <A href="https://www.longview.org/careers/">careers page</A>.
      </>
    ),
  },
  {
    text: 'Longview\'s hiring materials said "In 2026, we aim to move $200 million — making us the second largest funder in that field." That page has since been taken down; an archived copy survives. Re-checked across their sitemaps on December 15, 2026: no live Longview page states a 2026 target. Their now-delisted COO posting said only that they expect 2026 to be "substantially bigger" than 2025.',
    node: (
      <>
        Longview&apos;s{' '}
        <A href="https://web.archive.org/web/20260520132637/https://www.longview.org/careers/people-operations-associate/">
          hiring materials
        </A>{' '}
        said &ldquo;In 2026, we aim to move $200 million — making us the second largest funder in
        that field.&rdquo; That page has since been taken down; an archived copy survives.
        Re-checked across their sitemaps on December 15, 2026: no live Longview page states a 2026
        target. Their now-delisted COO posting said only that they expect 2026 to be
        &ldquo;substantially bigger&rdquo; than 2025.
      </>
    ),
  },
  {
    text: 'forum.effectivealtruism.org/topics/macroscopic-ventures',
    node: (
      <A href="https://forum.effectivealtruism.org/topics/macroscopic-ventures">
        https://forum.effectivealtruism.org/topics/macroscopic-ventures
      </A>
    ),
  },
  {
    text: 'Macroscopic\'s grants page says "This year, we plan to give up to $100m in total to organizations and individuals in our focus areas." Their job posting says they are deploying "up to $100+ million this year."',
    node: (
      <>
        <A href="https://macroscopic.org/grants">Macroscopic&apos;s grants page</A>
        &nbsp;says &ldquo;This year, we plan to give up to $100m in total to organizations and
        individuals in our focus areas.&rdquo; Their{' '}
        <A href="https://jobs.ashbyhq.com/macroscopic/0d80e3a8-2ffd-4bef-8485-03f764732a6e">
          job posting
        </A>{' '}
        says they are deploying &ldquo;up to $100+ million this year.&rdquo;
      </>
    ),
  },
  {
    text: 'An Astralis job posting dated August 2026, on a third-party job board that has since gone offline, says: "In 2026 alone, we have already mobilized >$60M, and we plan to mobilize a total of ~$100M by the end of the year." The same posting says they raised and deployed more than $30M to more than 15 grantees in their first 18 months, and that their goal for 2027 is to make $100M in grants. Their own site publishes no totals.',
    node: (
      <>
        An Astralis job posting dated August 2026, on a third-party job board that has since gone
        offline, says: &ldquo;In 2026 alone, we have already mobilized &gt;$60M, and we plan to
        mobilize a total of ~$100M by the end of the year.&rdquo; The same posting says they raised
        and deployed more than $30M to more than 15 grantees in their first 18 months, and that
        their goal for 2027 is to make $100M in grants. Their own site publishes no totals.
      </>
    ),
  },
  {
    text: 'survivalandflourishing.fund/2025/recommendations',
    node: (
      <A href="https://survivalandflourishing.fund/2025/recommendations">
        https://survivalandflourishing.fund/2025/recommendations
      </A>
    ),
  },
  {
    text: 'survivalandflourishing.fund/2025/recommendations',
    node: (
      <A href="https://survivalandflourishing.fund/2025/recommendations">
        https://survivalandflourishing.fund/2025/recommendations
      </A>
    ),
  },
  {
    text: 'SFF\'s 2026 Main Round recommendations say "The total funding recommended in this round is $63.13MM, exceeding our $14MM-$28MM estimate... The total funding expected to be distributed in association with this round is $63.64MM," and warn that "Details of some recommendations may change later." That is the Main Round alone; the three themed rounds, estimated at $6-12MM in total, were due to be announced in November 2026 and have not been published. Their application page had estimated "$20MM - $40MM in funding will collectively be distributed across all rounds and tracks."',
    node: (
      <>
        SFF&apos;s{' '}
        <A href="https://survivalandflourishing.fund/2026/recommendations">
          2026 Main Round recommendations
        </A>{' '}
        say &ldquo;The total funding recommended in this round is $63.13MM, exceeding our
        $14MM&ndash;$28MM estimate... The total funding expected to be distributed in association
        with this round is $63.64MM,&rdquo; and warn that &ldquo;Details of some recommendations may
        change later.&rdquo; That is the Main Round alone; the three themed rounds, estimated at
        $6&ndash;12MM in total, were due to be announced in November 2026 and have not been
        published. Their{' '}
        <A href="https://survivalandflourishing.fund/2026/application">application page</A> had
        estimated &ldquo;$20MM - $40MM in funding will collectively be distributed across all rounds
        and tracks.&rdquo;
      </>
    ),
  },
  {
    text: 'Lightcone Commons\' own site: "Round one is complete: $45.1M granted." Oliver Habryka\'s November 10, 2026 write-up puts it at "23 funders coordinated to grant $45.1M, and 147 projects received funding." Round two\'s funders confirmed their grants on December 14, 2026; no round two total is published.',
    node: (
      <>
        <A href="https://www.lightconecommons.com/">Lightcone Commons&apos; own site</A>:
        &ldquo;Round one is complete: $45.1M granted.&rdquo; Oliver Habryka&apos;s{' '}
        <A href="https://www.lesswrong.com/posts/3ASLq8ePNqkbeGqdj/lightcone-commons-round-1-complete-round-2-underway">
          November 10, 2026 write-up
        </A>{' '}
        puts it at &ldquo;23 funders coordinated to grant $45.1M, and 147 projects received
        funding.&rdquo; Round two&apos;s funders confirmed their grants on December 14, 2026; no
        round two total is published.
      </>
    ),
  },
  {
    text: 'Estimate. AISTOF publishes no year-by-year or itemised figures of its own, only the running totals on its Manifund account.',
    node: (
      <>
        Estimate. AISTOF publishes no year-by-year or itemised figures of its own, only the running
        totals on its Manifund account.
      </>
    ),
  },
  {
    text: 'Private communications',
    node: <>Private communications</>,
  },
  {
    text: 'schmidtsciences.org new $10M AI safety science program (foundational research)',
    node: (
      <A href="https://www.schmidtsciences.org/new-10-million-ai-safety-science-program-launched-for-foundational-research/">
        https://www.schmidtsciences.org/new-10-million-ai-safety-science-program-launched-for-foundational-research/
      </A>
    ),
  },
  {
    text: 'The February 2025 announcement says they selected 27 projects, and a July 2025 release puts it at "more than $10 million in grants to 27 research projects." Their Science of Trustworthy AI page also lists a second cohort of 21 inference-time-compute projects, for 48 in total, and publishes no award date or dollar total for those. University announcements of two of them — UT Austin on March 6, 2026 and Stanford on March 30, 2026 — date that cohort to early 2026, and both principal investigators now appear in Schmidt\'s awardees directory even though its year filter stops at 2025. So they are not counted in the 2025 figure.',
    node: (
      <>
        The{' '}
        <A href="https://www.schmidtsciences.org/new-10-million-ai-safety-science-program-launched-for-foundational-research/">
          February 2025 announcement
        </A>{' '}
        says they selected 27 projects, and a{' '}
        <A href="https://www.schmidtsciences.org/schmidt-sciences-joins-global-research-effort-to-safeguard-ai/">
          July 2025 release
        </A>{' '}
        puts it at &ldquo;more than $10 million in grants to 27 research projects.&rdquo; Their{' '}
        <A href="https://www.schmidtsciences.org/trustworthy-ai/">Science of Trustworthy AI page</A>{' '}
        also lists a second cohort of 21 inference-time-compute projects, for 48 in total, and
        publishes no award date or dollar total for those. University announcements of two of them
        &mdash;{' '}
        <A href="https://ece.utexas.edu/news/wang-receives-science-trustworthy-ai-grant">
          UT Austin
        </A>{' '}
        on March 6, 2026 and{' '}
        <A href="https://msande.stanford.edu/news/vasilis-syrgkanis-receives-schmidt-sciences-science-trustworthy-ai-award">
          Stanford
        </A>{' '}
        on March 30, 2026 &mdash; date that cohort to early 2026, and both principal investigators
        now appear in Schmidt&apos;s{' '}
        <A href="https://www.schmidtsciences.org/awardees/">awardees directory</A> even though its
        year filter stops at 2025. So they are not counted in the 2025 figure.
      </>
    ),
  },
  {
    text: 'Estimate: totals for their 2026 AI safety RFPs were not published, and none of the three has announced awardees; the multi-agent call\'s own "Autumn 2026" decision window has passed. The 21 inference-time-compute awards appear to have landed in early 2026 but carry no published total, so the 2026 figure stays an estimate. The live page for the 2026 Science of Trustworthy AI RFP has since been taken down (it now 404s); an archived copy survives.',
    node: (
      <>
        Estimate: totals for their 2026 AI safety RFPs were not published, and none of the three has
        announced awardees; the multi-agent call&apos;s own &ldquo;Autumn 2026&rdquo; decision
        window has passed. The 21 inference-time-compute awards appear to have landed in early 2026
        but carry no published total, so the 2026 figure stays an estimate. The live page for the{' '}
        <A href="https://web.archive.org/web/20260222153754/https://www.schmidtsciences.org/opportunity/2026-science-of-trustworthy-ai-rfp/">
          2026 Science of Trustworthy AI RFP
        </A>{' '}
        has since been taken down (it now 404s); an archived copy survives.
      </>
    ),
  },
  {
    text: 'The monthly series behind their about page shows 33 grants totalling $170,874 in 2025 and 32 totalling $8,305 in 2024, against $13.1M across 1,460 grants in 2026. Open applications for their first program, Rapid Grants, began in November 2025 and were relaunched at scale in April 2026.',
    node: (
      <>
        The monthly series behind their <A href="https://bluedot.org/about">about page</A> shows 33
        grants totalling $170,874 in 2025 and 32 totalling $8,305 in 2024, against $13.1M across
        1,460 grants in 2026. Open applications for their first program,{' '}
        <A href="https://blog.bluedot.org/p/on-5m-of-rapid-grants">Rapid Grants</A>, began in
        November 2025 and were relaunched at scale in April 2026.
      </>
    ),
  },
  {
    text: 'Their about page reported $13,288,168 across 1,530 grants when checked on December 15, 2026 — it publishes a running total with no as-of date — of which $13,108,989 across 1,460 grants is 2026 giving, with two weeks of the year still to run. Note that the browsable grantee list is incomplete: it showed 1,015 entries against the 1,401-grant rapid grants headline.',
    node: (
      <>
        Their <A href="https://bluedot.org/about">about page</A> reported $13,288,168 across 1,530
        grants when checked on December 15, 2026 — it publishes a running total with no as-of date —
        of which $13,108,989 across 1,460 grants is 2026 giving, with two weeks of the year still to
        run. Note that the browsable grantee list is incomplete: it showed 1,015 entries against the{' '}
        <A href="https://bluedot.org/grants/rapid">1,401-grant rapid grants</A> headline.
      </>
    ),
  },
  {
    text: 'Estimate: Jan Beckers committed €50M over three to seven years in September 2026, or roughly €7–17M a year. They publish no annual budget, grant totals, or grant counts.',
    node: (
      <>
        Estimate: Jan Beckers{' '}
        <A href="https://www.gtr-foundation.org/press/german-tech-investor-jan-beckers-commits-eur-50-million-to-reducing-the-risks-of-advanced-ai">
          committed &euro;50M over three to seven years
        </A>{' '}
        in September 2026, or roughly &euro;7&ndash;17M a year. They publish no annual budget, grant
        totals, or grant counts.
      </>
    ),
  },
  {
    text: 'Around $5.9M donated in calendar 2025, per the data behind manifund.org/about, whose headline tiles show all-time totals but whose charts break donations down by month and quarter.',
    node: (
      <>
        Around $5.9M donated in calendar 2025, per the data behind{' '}
        <A href="https://manifund.org/about">manifund.org/about</A>, whose headline tiles show
        all-time totals but whose charts break donations down by month and quarter.
      </>
    ),
  },
  {
    text: 'Distinct projects that received funding in 2025, per the data behind manifund.org/about. The site counts projects, not grants: a project funded by several donors counts once.',
    node: (
      <>
        Distinct projects that received funding in 2025, per the data behind manifund.org/about. The
        site counts projects, not grants: a project funded by several donors counts once.
      </>
    ),
  },
  {
    text: 'Around $7.59M donated between January 1 and December 15, 2026, per the data behind manifund.org/about, which puts the run rate to year end at about $7.9M.',
    node: (
      <>
        Around $7.59M donated between January 1 and December 15, 2026, per the data behind{' '}
        <A href="https://manifund.org/about">manifund.org/about</A>, which puts the run rate to year
        end at about $7.9M.
      </>
    ),
  },
  {
    text: "LTFF grants recorded for 2025 in the EA Funds grants database. That database is incomplete: it lists 700 LTFF grants totalling $30.6M all-time, while the fund's own successor announcement says LTFF made 820+ grants totalling just under $35M since 2017. The payout chart carried in EA Funds' own fund-page data shows the higher figure — 826 grants totalling $35.6M — so roughly 126 grants and $5.0M are missing from the public database. That chart does not render on an LTFF or Transformative AI Fund page, though the Long-Term Future series is still carried in the page data across EA Funds' fund pages. For 2025 specifically the two sources agree exactly, at 20 grants and $1,156,340.",
    node: (
      <>
        LTFF grants recorded for 2025 in the{' '}
        <A href="https://funds.effectivealtruism.org/grants">EA Funds grants database</A>. That
        database is incomplete: it lists 700 LTFF grants totalling $30.6M all-time, while the
        fund&apos;s own{' '}
        <A href="https://forum.effectivealtruism.org/posts/dYuNi5Rh68o9YKstg/ea-funds-is-launching-the-transformative-ai-fund">
          successor announcement
        </A>{' '}
        says LTFF made 820+ grants totalling just under $35M since 2017. The payout chart carried in
        EA Funds&apos; own fund-page data shows the higher figure — 826 grants totalling $35.6M — so
        roughly 126 grants and $5.0M are missing from the public database. That chart does not
        render on an LTFF or Transformative AI Fund page, though the Long-Term Future series is
        still carried in the page data across EA Funds&apos; fund pages. For 2025 specifically the
        two sources agree exactly, at 20 grants and $1,156,340.
      </>
    ),
  },
  {
    text: 'The LTFF closed in August 2026 with around $3.7M left: roughly $2.8M for existing applicants, mostly through the first Lightcone Commons round, and around $0.9M seeding the Transformative AI Fund, which is fundraising for more.',
    node: (
      <>
        The LTFF{' '}
        <A href="https://forum.effectivealtruism.org/posts/dtZ9wbKWjtvGWDRJx/closing-the-ltff-spending-down-funds-and-a-new-ai-fund-at-ea">
          closed in August 2026
        </A>{' '}
        with around $3.7M left: roughly $2.8M for existing applicants, mostly through the first
        Lightcone Commons round, and around $0.9M seeding the Transformative AI Fund, which is
        fundraising for more.
      </>
    ),
  },
  {
    text: 'Their grants page says they have made ~$4M of grants since launching in December 2023 but itemizes only their November 2026 distribution, made through Lightcone Commons: 61 grants totalling $1,968,005, from $411 to $682,757. Their earlier grants are not published, so there are no 2025 figures. They now say they distribute monthly, so the 2026 figure is a floor.',
    node: (
      <>
        Their <A href="https://www.airiskfund.com/grants">grants page</A> says they have made ~$4M
        of grants since launching in December 2023 but itemizes only their November 2026
        distribution, made through Lightcone Commons: 61 grants totalling $1,968,005, from $411 to
        $682,757. Their earlier grants are not published, so there are no 2025 figures. They now say
        they distribute monthly, so the 2026 figure is a floor.
      </>
    ),
  },
]

function Footnote({ n }: { n: number }) {
  return (
    <a
      href={`#note-${n}`}
      title={NOTES[n - 1]?.text}
      className="ml-0.5 align-super text-[0.65em] font-medium text-orange-600 no-underline hover:underline"
    >
      {n}
    </a>
  )
}

function NumCell({ cell }: { cell: Cell }) {
  return (
    <>
      {cell.v}
      {cell.n ? <Footnote n={cell.n} /> : null}
    </>
  )
}

function Check({ on }: { on: boolean }) {
  return on ? <span className="text-orange-600">✓</span> : <span className="text-gray-300">—</span>
}

function AtAGlanceTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-gray-300 text-left text-gray-500">
            <th className="p-2 font-semibold">Funder name</th>
            <th className="p-2 font-semibold">$ donated in 2025</th>
            <th className="p-2 font-semibold"># grants made in 2025</th>
            <th className="p-2 font-semibold">Expected $ donated in 2026</th>
            <th className="p-2 font-semibold">FTE</th>
            <th className="p-2 text-center font-semibold">General applications</th>
            <th className="p-2 text-center font-semibold">Open RFPs</th>
            <th className="p-2 text-center font-semibold">Accepting donations</th>
          </tr>
        </thead>
        <tbody>
          {AT_A_GLANCE.map((row) => (
            <tr key={row.name} className="border-b border-gray-100 align-top">
              <td className="p-2 font-medium">
                {row.href ? <A href={row.href}>{row.name}</A> : row.name}
              </td>
              <td className="p-2">
                <NumCell cell={row.donated2025} />
              </td>
              <td className="p-2">
                <NumCell cell={row.grants2025} />
              </td>
              <td className="p-2">
                <NumCell cell={row.expected2026} />
              </td>
              <td className="p-2">{row.fte}</td>
              <td className="p-2 text-center">
                <Check on={row.generalApps} />
              </td>
              <td className="p-2 text-center">
                <Check on={row.openRfps} />
              </td>
              <td className="p-2 text-center">
                <Check on={row.donations} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Funder({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-gray-200 py-1">
      <summary className="cursor-pointer list-none py-2 font-semibold text-gray-900 marker:content-none">
        <span className="mr-2 inline-block text-orange-500 transition-transform group-open:rotate-90">
          ▸
        </span>
        {title}
      </summary>
      <div className="prose-sm pb-3 pl-6 text-sm text-gray-600 [&_a]:text-orange-600 [&_li]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </details>
  )
}

function CollapsibleSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group mt-12">
      <summary className="flex cursor-pointer list-none items-center text-2xl font-bold text-gray-900 marker:content-none">
        <span className="mr-2 inline-block text-orange-500 transition-transform group-open:rotate-90">
          ▸
        </span>
        {title}
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  )
}

export default function AisFunderBulletinPage() {
  return (
    <div className="px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-1 text-3xl font-bold tracking-tight text-gray-900">
          AI Safety Funder Bulletin
        </h1>
        <p className="mb-6 text-sm text-gray-400">Last updated {LAST_UPDATED}</p>

        <div className="space-y-4 text-gray-600">
          <p>
            This is a digest of funders in the AI safety space. The goal is to give an overview of
            who is funding in the space that includes the most relevant information for people
            seeking funds, looking to donate, or looking to work in grantmaking.
          </p>
          <p>
            These tables are a rough summary of the numbers in the digest and the numbers are often
            best guesses based on public info; more detail is in the writeup and the footnotes. For
            funders that do work in multiple cause areas, it only considers grantmaking and staff
            focused on AIS. Some of the funding may repeat between rows—e.g. Coefficient donating to
            BlueDot or AISTOF making grants through Manifund—but this shouldn&apos;t substantially
            change the big-picture numbers.
          </p>
          <p>
            This is intended to be a living document that updates regularly. If you have any
            corrections, please reach out!
          </p>
        </div>

        <h2 className="mb-4 mt-10 text-2xl font-bold text-gray-900">At a glance</h2>
        <AtAGlanceTable />

        <h2 className="mb-2 mt-12 text-2xl font-bold text-gray-900">Funder profiles</h2>
        <p className="mb-4 text-sm text-gray-500">
          These are roughly sorted by money moved per year.
        </p>

        <div className="rounded-lg border border-gray-200">
          <div className="px-4">
            <Funder title="Coefficient Giving">
              <ul>
                <li>
                  <A href="https://coefficientgiving.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Previously Open Philanthropy, it grew out of a partnership between GiveWell
                      (founded in 2007 by Holden Karnofsky and Elie Hassenfeld) and Good Ventures
                      (foundation started in 2011 by Cari Tuna and Dustin Moskovitz). They&apos;re
                      mainly funded by Tuna and Moskovitz, but looking to work with more donors.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      The biggest funder in the space by far; AI safety is one of a dozen cause
                      areas they make grants in. Grants are usually sourced through their own
                      research rather than applications.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations: allocating{' '}
                      <A href="https://forum.effectivealtruism.org/posts/sHF2yjAnNNhxZ56jf/coefficient-giving-is-hiring-grantmakers-and-senior">
                        $1b to catastrophic risks in 2026
                      </A>
                    </li>
                    <li>grant sizes: $12k to $160m</li>
                    <li>
                      number of grants: the Navigating Transformative AI Fund lists 188 in 2025
                      ($362.1m) and 76 so far in 2026 ($291.3m); the GCR Opportunities Fund lists 43
                      ($85.0m) and 14 ($68.2m)
                    </li>
                    <li>
                      note that the public grants database understates their AI giving: their $160m
                      grant to Resolution, announced in July 2026, does not appear in it
                    </li>
                    <li>
                      staff: 217 total. 43 of the 119 staff working on grants are on AI-focused
                      teams, and I estimated 75 total by amortizing the staff working on operations,
                      communications, and partnerships.
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      On November 25, 2026 Claire Zabel, who leads their short-timelines special
                      projects team, argued{' '}
                      <A href="https://multipliercg.substack.com/p/run-dont-walk-to-a-short-timelines">
                        in a personal capacity
                      </A>{' '}
                      that anyone who takes short timelines seriously should move within a month
                      into a role that is responsive to them, and that outside scrutiny of AI
                      companies, coordination work, slowdown advocacy and communications are the
                      most promising places to go.
                    </li>
                    <li>
                      Their grants list now shows{' '}
                      <A href="https://coefficientgiving.org/grants/operating-support/">
                        $50.5m in operating support
                      </A>{' '}
                      to the Mathematical AI Safety Institute, dated November 12, 2026: the
                      institute being established by Fields Medallist Jacob Tsimerman, which their{' '}
                      <A href="https://coefficientgiving.org/research/were-urgently-scaling-our-work-on-ai-and-biosecurity/">
                        September 2026 scaling post
                      </A>{' '}
                      had put at $10m.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding:
                      <ul>
                        <li>
                          They have open RFPs for:
                          <ul>
                            <li>
                              <A href="https://coefficientgiving.org/funds/navigating-transformative-ai/funding-for-work-that-builds-capacity-to-address-risks-from-transformative-ai/">
                                capacity-building
                              </A>{' '}
                              (e.g. training and mentorship programs, events, groups, coworking
                              spaces, media, online infrastructure, career advising) — decisions
                              within 3 months
                            </li>
                            <li>
                              <A href="https://coefficientgiving.org/funds/global-catastrophic-risks-opportunities/funding-for-programs-and-events-on-global-catastrophic-risk-effective-altruism-and-other-topics/">
                                programs and events
                              </A>{' '}
                              on global catastrophic risk, effective altruism, and related topics —
                              decisions within 3 months
                            </li>
                          </ul>
                          Their career development and transition funding RFP has closed: that
                          program moved to{' '}
                          <A href="https://bluedot.org/grants/career-transition">BlueDot Impact</A>{' '}
                          on September 4, 2026.
                        </li>
                        <li>
                          <A href="https://coefficientgiving.org/tailwind/">Project Tailwind</A>{' '}
                          (launched September 9, 2026) is a call for founders to start new AI safety
                          organizations targeting catastrophic risks, with a{' '}
                          <A href="https://coefficientgiving.org/tailwind/initiatives/">
                            list of initiatives
                          </A>{' '}
                          they want funded. Funding runs from pre-seed ($200k-$2m) through seed
                          ($2m-$20m) to scale ($20m-$200m+). Their public{' '}
                          <A href="https://coefficientgiving.org/tailwind/get-involved/">
                            call for expressions of interest
                          </A>{' '}
                          closed on November 15, 2026; they{' '}
                          <A href="https://coefficientgiving.substack.com/p/november-2026-newsletter">
                            say
                          </A>{' '}
                          they will continue to make Tailwind grants to founders they find through
                          their own outreach and referrals.
                        </li>
                        <li>
                          Their GCR capacity building team also takes a{' '}
                          <A href="https://op-gcrcb-general-form.paperform.co/">
                            general application
                          </A>{' '}
                          for work relevant to their goals that doesn&apos;t fit one of the programs
                          above.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Donate: they are recruiting funders giving &gt; $250k/year; reach out to{' '}
                      <A href="mailto:partnerwithus@coefficientgiving.org">
                        partnerwithus@coefficientgiving.org
                      </A>
                    </li>
                    <li>
                      Apply for a job: as of December 15, 2026 their{' '}
                      <A href="https://coefficientgiving.org/about-us/careers/">careers page</A>{' '}
                      says &ldquo;There are no open roles at this time.&rdquo; You can still submit
                      a general{' '}
                      <A href="https://jobs.ashbyhq.com/coefficientgiving/2cc48fa8-97aa-47d8-b367-bf3b66cdba3f">
                        expression of interest
                      </A>
                      , and the page now also points would-be founders at Project Tailwind
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="OpenAI Foundation">
              <ul>
                <li>
                  <A href="https://openaifoundation.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      A nonprofit that owns a large stake in OpenAI, spun off in 2025. Their AI
                      resilience team is run by OpenAI cofounder Wojciech Zaremba.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      They now describe three priority programs: life sciences and curing diseases,
                      AI resilience, and civil society and philanthropy. They treat the economic
                      impacts of AI as &ldquo;part of the broader AI resilience agenda&rdquo; but
                      say that, &ldquo;given the scale of the economic transition,&rdquo; they are
                      developing that work as a separate program. Within AI resilience, they&apos;re
                      focused on bio-resilience, cyber-resilience, AI model safety, and AI&apos;s
                      impact on young people.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations:{' '}
                      <A href="https://openaifoundation.org/news/resilience-in-the-age-of-ai">
                        $130m+ in AI resilience grants
                      </A>{' '}
                      that they said in June 2026 they were working to finalize
                    </li>
                    <li>
                      staff: 3 publicly named in AI resilience — Wojciech Zaremba; Dan Wattendorf,
                      whom Zaremba{' '}
                      <A href="https://x.com/woj_zaremba/status/2083256852255736256">announced</A>{' '}
                      on July 31, 2026 as Head of Bio-Resilience; and Lennart Heim, who{' '}
                      <A href="https://x.com/ohlennart/status/2089751620426809854">joined</A> on
                      August 18, 2026 as Director of AI Resources. They said in August 2026 that the
                      team is &ldquo;still small&rdquo;
                    </li>
                    <li>
                      as of December 15, 2026 the Foundation still hasn&apos;t published a list of
                      the AI resilience grants it described as being finalized in June
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for a job: they&apos;re hiring for 10 roles, all in San Francisco,
                      listed <A href="https://openaifoundation.org/careers#open-roles">here</A>, and
                      the page also takes a general expression of interest. The three AI Resilience
                      roles are a Program Director for AI Verification, a Program Officer for AI
                      Resources, and a Director of Bio Partnerships.
                    </li>
                    <li>
                      Apply for funding: the Foundation has no application route for AI safety work,
                      and has not published one.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Longview Philanthropy">
              <ul>
                <li>
                  <A href="https://www.longview.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Founded in 2018 by barrister Natalie Cargill, who is now listed simply as
                      Founder; Simran Dhaliwal is CEO.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      Primarily a donor advisor: they design giving strategies for major
                      philanthropists and move most money via grant recommendations, alongside their
                      own funds. Live fund pages cover the{' '}
                      <A href="https://www.longview.org/fund/frontier-ai-fund/">Frontier AI Fund</A>{' '}
                      and the Nuclear Weapons Policy Fund; a private digital-minds fund they have
                      called both the Digital Minds Fund and the Digital Sentience Fund has no live
                      page, and the card for it on their AI page links to a 404. The{' '}
                      <A href="https://www.longview.org/fund/emerging-challenges-fund/">
                        Emerging Challenges Fund
                      </A>{' '}
                      is closed to new donations, with a final grant report still to come.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations: they directed over $75m in 2025 and say they expect 2026 to be
                      &ldquo;substantially bigger&rdquo;; their (now removed) hiring materials
                      earlier said they aimed to move $200m in 2026. The only per-fund figure they
                      publish is for the{' '}
                      <A href="https://www.longview.org/fund/frontier-ai-fund/">Frontier AI Fund</A>
                      , which &ldquo;supported 18 organizations&rdquo; in its first nine months,
                      December 2024 to September 2025.
                    </li>
                    <li>
                      staff: 39 listed as of December 15, 2026, with 12 of them in the AI program
                      and 10 of those with AI in the title (an 11th, an Advisor, AI Program, sits in
                      the advisory team); around half the org working on AIS gets 19. Katie Hearsum
                      is President and Will Stoetzer Chief Operating Officer.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: they post periodic RFPs{' '}
                      <A href="https://www.longview.org/grantmaking/#funding-opportunities">here</A>
                      , though none are open right now; otherwise opportunities are sourced via
                      proactive research.
                    </li>
                    <li>
                      Donate: <A href="https://www.longview.org/contact/">contact form</A>;
                      they&apos;re interested in donors giving at least $1m/year for advisory
                      services, and their private funds are open to donors giving over $100k.
                    </li>
                    <li>
                      Apply for a job: their{' '}
                      <A href="https://www.longview.org/careers/">careers page</A> lists no open
                      roles and takes general applications only.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Macroscopic">
              <ul>
                <li>
                  <A href="https://macroscopic.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Swiss nonprofit founded by Ruairí Donnelly, Jonas Vollmer, David Althaus, and
                      Daniel Kestenholz in 2019. Formerly Center for Emerging Risk Research and
                      Polaris Ventures.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      Within AI safety, they&apos;re focused on preventing AI misuse, AI welfare,
                      and cooperation between advanced AI systems. They also donate to reason &amp;
                      democracy and animal welfare and do for-profit investing in their areas of
                      interest.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>donating: up to $100m this year</li>
                    <li>grant sizes: $100k to $15m</li>
                    <li>
                      staff: 16 listed on their{' '}
                      <A href="https://macroscopic.org/about">about page</A> as of December 15,
                      2026. AI governance is the only named AI program and has one grants director
                      and one grants associate; three roles are pure operations.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: you can email{' '}
                      <A href="mailto:info@macroscopic.org">info@macroscopic.org</A>, though most
                      grants are sourced through proactive research and they don&apos;t respond to
                      most proposals
                    </li>
                    <li>
                      Donate: they&apos;re not seeking donations, but their about page says that if
                      you&apos;re interested in donating &gt; $1m to their focus areas they may be
                      able to advise you, and that they want to connect with foundations and
                      philanthropists with overlapping interests
                    </li>
                    <li>
                      Apply for a job: no current open roles, but you can express interest{' '}
                      <A href="https://jobs.ashbyhq.com/macroscopic/0d80e3a8-2ffd-4bef-8485-03f764732a6e">
                        here
                      </A>
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Astralis Foundation">
              <ul>
                <li>
                  <A href="https://astralisfoundation.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      A UK not-for-profit with a Swedish sister foundation, Stiftelsen Astralis; the
                      team works remotely across the UK, US, and Sweden. They pool money from
                      &ldquo;well over a dozen donors across several countries,&rdquo; with no
                      single donor dominating, and take no money from major AI companies or their
                      employees, governments, or political parties active in AI policy. Their main
                      vehicle is a pooled fund called Shared Horizons.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      They fund neglected work to make advanced AI secure and beneficial, focused on
                      AI safety capacity and international cooperation in Asia, including China, and
                      AI progress, safety and governance capacity in Europe. They are also scoping
                      AI company oversight. Named grantees include the Institute for Law &amp;
                      AI&apos;s EU team, the Singapore AI Safety Hub, and the Simon Institute for
                      Longterm Governance. With Macroscopic they ran a{' '}
                      <A href="https://middlepowers.ai/">$10m request for proposals</A> on the role
                      of middle powers in the AI transition, most grants $100k-$2m, which closed to
                      applications on October 23, 2026.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations: an August 2026 job posting said they had mobilized more than $60m
                      in 2026 and planned to reach around $100m by year end, after raising and
                      deploying more than $30m to more than 15 grantees in their first 18 months;
                      their own site publishes no totals
                    </li>
                    <li>
                      staff: 14 listed on their{' '}
                      <A href="https://astralisfoundation.org/our-people">team page</A>, plus 6
                      board members across the UK and Swedish entities
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: they don&apos;t take unsolicited requests. You can email{' '}
                      <A href="mailto:ops@astralisfoundation.org">ops@astralisfoundation.org</A>{' '}
                      about funding, partnering, or ideas.
                    </li>
                    <li>
                      Donate: they take donations from qualifying donors under their gift acceptance
                      policy; get in touch at the same address.
                    </li>
                    <li>
                      Apply for a job: their job board lists no open roles, but you can submit an
                      expression of interest via their{' '}
                      <A href="https://astralisfoundation.org/careers">careers page</A> or email{' '}
                      <A href="mailto:hiring@astralisfoundation.org">
                        hiring@astralisfoundation.org
                      </A>
                      ; their homepage says they expect to be hiring in operations and donor-facing
                      work over the coming months.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Survival and Flourishing Fund (SFF)">
              <ul>
                <li>
                  <A href="https://survivalandflourishing.fund/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Founded in 2019 and funded by Jaan Tallinn, who was joined by Dustin Moskovitz
                      as a second Funder in the 2026 Main Round &mdash; SFF&apos;s first round with
                      more than one Funder since 2023.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      SFF is a virtual fund focused on organizing grant processes to support the
                      long-term survival and flourishing of sentient life. Most grants go to
                      reducing AI x-risk. Jaan Tallinn&apos;s priorities include efforts to restrict
                      AI—datacenter certifications, speed limits, liability laws, labeling
                      requirements, veto committees, and off-switches—as well as constructive
                      efforts to set examples for the positive use of AI—AI assistance for human
                      intelligence, AI healthcare tech, positive moralities, safety specs for AI,
                      and hardware-level AI controls.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      their homepage chart puts annual totals at $33m (2023), $41m (2024) and $35m
                      (2025), rising to $64m in 2026, and says SFF &ldquo;has organized ~$216MM in
                      philanthropic gifts and grants&rdquo; to date; in 2025 they recommended
                      $34.33m across 88 grants, and the 2026 Main Round recommended $63.13m across
                      115 grants
                    </li>
                    <li>
                      staff: 10 people listed at Survival and Flourishing Corp, plus a 2-person
                      board (Andrew Critch and Eric Rogstad). Recommendations are done by part-time
                      recommenders &mdash; twelve of them across three tracks in 2026, two
                      anonymous.
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      Recommendations for their three themed rounds &mdash; climate change (closed
                      June 10), animal welfare (closed June 24), and human self-enhancement and
                      empowerment (closed July 8), $2-4m each &mdash; were due in November 2026 and
                      have not been published; their{' '}
                      <A href="https://survivalandflourishing.fund/2026/application">
                        application page
                      </A>{' '}
                      still lists November 2026, with funding to be disbursed before the end of
                      March 2027. Until they land, the $64m on their homepage chart covers the Main
                      Round alone.
                    </li>
                    <li>
                      The 2026 Main Round, split into Main, Freedom, and Fairness tracks, closed on
                      April 22, and its{' '}
                      <A href="https://survivalandflourishing.fund/2026/recommendations">
                        recommendations
                      </A>{' '}
                      were published on September 30, 2026: $63.13m recommended across 115 grants,
                      with $63.64m expected to be distributed in association with the round &mdash;
                      roughly double their own $14-28m estimate. Jaan Tallinn funds $34.10m of it
                      and Dustin Moskovitz $29.03m. The track totals inverted their expectations:
                      the Freedom Track came in at $31.22m against a $2-4m estimate, making it the
                      largest track, with the Main Track at $13.49m and the Fairness Track at
                      $8.02m; a further $10.40m is attributed to a Synthetic Mean Recommender. In a
                      September 9, 2026{' '}
                      <A href="https://survivalandflourishing.com/2026-update">update</A>, SFC CEO
                      Ethan Ashkie said the round&apos;s process &ldquo;created confusion and
                      uncertainty, backlash from some Evaluators, delays in grant decisions, and
                      ultimately meant that some applications which SFF Evaluators recommended
                      funding for were not facilitated by SFC.&rdquo;
                    </li>
                    <li>
                      On October 3, 2026 SFF publicly withdrew its grant recommendation to John
                      Wentworth over &ldquo;public statements... which we found objectionable,
                      disturbing, and contrary to the values of SFF&rdquo;; an earlier Speculation
                      Grant had already been disbursed, and he no longer appears in the 2026
                      recommendations.
                    </li>
                    <li>
                      They have announced a{' '}
                      <A href="https://survivalandflourishing.com/ispa-prize">
                        $5-20m ISPA Inspection Prize
                      </A>{' '}
                      for initiating &ldquo;Independently Supervised and Peer-Assisted&rdquo;
                      inspections between frontier AI labs, aimed at pre-deployment security risks
                      like lab leaks and sandbox exfiltration. Jaan Tallinn will contribute at least
                      $5m, plus another $5m at a 1:2 matching rate with other funders. See Get
                      involved below.
                    </li>
                    <li>
                      Their programs list now includes an{' '}
                      <A href="https://survivalandflourishing.fund/advisory-organizations-panel">
                        Advisory Organizations Panel
                      </A>
                      , &ldquo;a set of trusted outside organizations that SFC consults for
                      non-binding input on proposed grants where the balance of potential positive
                      and negative impacts is in live debate&rdquo; &mdash; a response to the 2026
                      process problems described above. It was formed in 2026 by invitation and has
                      nine participants, of whom four are named (the Center for AI Safety, CHAI, FAR
                      AI, and the Foundation for American Innovation); they were asked to review
                      30-35 proposed grants and give a positive, negative, or abstaining opinion.
                      SFC says the panel has no decision-making power and no formal role in the
                      S-Process, and that it does not want to work with people who spread messages
                      advocating for violence, or to recommend funding for work that would
                      foreseeably inflame and coarsen public AI discourse.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding:{' '}
                      <A href="https://survivalandflourishing.fund/speculation-grants">
                        instructions
                      </A>{' '}
                      for applying to a Speculation Grant, and the{' '}
                      <A href="https://survivalandflourishing.com/ispa-prize">
                        ISPA Inspection Prize
                      </A>{' '}
                      is open with no deadline (there is no formal prize application, but an
                      eligibility inquiry form for optional advance vetting, and SFF will consider
                      grants to support prospective inspections)
                      <ul>
                        <li>
                          Speculation Grants are faster grants made outside the S-Process timeline.
                          Around 40 people serve as Speculators, each holding a budget of roughly
                          $400-500k to approve them from, for a combined budget of about $20m, up
                          from $4m when the program started.
                        </li>
                        <li>
                          Submitting an application also puts you in consideration for the next
                          S-Process Grant round. In fact, being awarded a Speculation Grant is how
                          you guarantee eligibility for a round, and SFF{' '}
                          <A href="https://survivalandflourishing.fund/2026/application">says</A>{' '}
                          over 95% of applications evaluated in past rounds received one.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Donate: No page states a policy on cofunders either way, but they did add a
                      second Funder in 2026; consider reaching out to{' '}
                      <A href="mailto:sff-contact@googlegroups.com">sff-contact@googlegroups.com</A>
                      .
                    </li>
                    <li>
                      Apply for a job: Survival and Flourishing Corp is hiring three roles — two{' '}
                      <A href="https://survivalandflourishing.com/careers/engineering-roles">
                        engineering roles
                      </A>{' '}
                      (full-stack and design) at $250k-$350k, plus a{' '}
                      <A href="https://survivalandflourishing.com/careers/product-manager">
                        Product Manager
                      </A>{' '}
                      at $100k-$150k. All are remote, with 2-4 in-person team weeks a year in the
                      Bay Area.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Lightcone Commons">
              <ul>
                <li>
                  <A href="https://www.lightconecommons.com/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Announced by Oliver Habryka in July 2026. The{' '}
                      <A href="https://www.lesswrong.com/posts/tjeoLz2GzfFMysZhg/lightcone-commons">
                        launch post
                      </A>{' '}
                      gave a tentative first-round funder list of Jaan Tallinn ($10m, conditional on
                      $10m coming from other funders), Dustin Moskovitz (~$5m for the first round,
                      $10m over the first year if it goes well), two anonymous donors ($3m+ and
                      $2m+), the LTFF and the AI Risk Mitigation Fund (~$2m each), Timothy
                      Telleen-Lawton (~$200k), and Andreas Stuhlmüller (~$100k). The{' '}
                      <A href="https://www.lesswrong.com/posts/3ASLq8ePNqkbeGqdj/lightcone-commons-round-1-complete-round-2-underway">
                        round one report
                      </A>{' '}
                      names all 23 participating funders, including Tallinn, Moskovitz, the LTFF,
                      the ARM Fund, Telleen-Lawton, Stuhlmüller, Daniel Kokotajlo, Nate Soares and
                      three anonymous funders, but publishes no per-funder amounts.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      The basic process is the same as the S-process used by SFF &mdash; evaluators
                      submit funding priorities, comment on each other&apos;s, and projects are
                      funded in proportion to recommended budgets &mdash; with several parts
                      redesigned to make it less time-intensive: no required meetings, no
                      requirement to review every application, no speculation-grant filter and no
                      required rubric. Participation is ongoing rather than round-based, and rounds
                      run every month. Invited &ldquo;direct grantors&rdquo; also get a budget to
                      make immediate unilateral grants, reimbursed out of the next round&apos;s
                      first allocations to that project.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      first round: $45.1m granted to 147 projects by 23 funders, of which $41.2m was
                      routed through evaluators, who were paid $693k
                    </li>
                    <li>
                      fees: 5% on top of grants — 3% to Lightcone Commons and 2% to evaluators,
                      lowered for funders moving large amounts
                    </li>
                    <li>
                      staff: recommendations done by part-time evaluators, seventeen in round one,
                      of whom{' '}
                      <A href="https://www.lightconecommons.com/profiles">
                        eleven publish their funding orders
                      </A>{' '}
                      — Eliezer Yudkowsky, Elizabeth Van Nostrand, Lowe Lundin (who also heads the
                      Transformative AI Fund, below), Nate Soares, Nathan Young, Oliver Habryka,
                      Richard Ngo, Robert Mushkatblat, Scott Siskind (who writes as Scott
                      Alexander), Stuart Buck and Zvi Mowshowitz. Others who don&apos;t publish
                      their orders include Yafah Edelman, Caleb Parikh, Tsvi Benson-Tilsen and Zach
                      Stein-Perlman
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      <A href="https://www.lightconecommons.com/">Round one</A> is complete: 23
                      funders granted $45.1m to 147 projects, with 79% of grants paid by more than
                      one funder and a median of four funders per grant. Disclosure is partial
                      &mdash; eleven of the seventeen evaluators publish their funding orders, and{' '}
                      <A href="https://www.lightconecommons.com/profiles/funders">
                        one funder of the 23
                      </A>
                      , the ARM Fund, has named its recipients, $1.97m of its $2.00m across 63
                      recipients. Manifold Markets said on{' '}
                      <A href="https://manifold.markets/Gen/how-much-money-will-manifold-receiv">
                        November 1, 2026
                      </A>{' '}
                      that &ldquo;funders on Lightcone Commons have decided to collectively grant
                      $275,000 to Manifold Markets.&rdquo; Round two&apos;s applications closed
                      November 15, evaluators finalized their orders December 8 and funders
                      confirmed their grants December 14; no total is published yet. Round
                      three&apos;s application deadline is January 1, 2027, and they say they will
                      run a round every month through 2027. Ought is also sponsoring an{' '}
                      <A href="https://epistemic.fund/">epistemics fund</A> on the platform, run by
                      Nathan Young, with planned grants of $500k-$5m; its applications closed
                      November 27.
                    </li>
                    <li>
                      The{' '}
                      <A href="https://corrigibilityresearch.org/fund">
                        Corrigibility Research Fund
                      </A>
                      , a Lightcone Infrastructure program managed by Max Harms, is disbursing at
                      least $200k in grants and prizes for corrigibility research in 2026. Its first
                      round awarded $132k to eight of more than 100 applicants over email; its{' '}
                      <A href="https://www.lesswrong.com/posts/jPWACbF4cRhfK5mwE/corrigibility-research-fund-grantees-round-2">
                        second
                      </A>
                      , announced on November 30, 2026 and the first run on Lightcone Commons,
                      awarded $70k to seven of about 120 applicants, with Harms writing that
                      &ldquo;the average application quality dropped significantly.&rdquo;
                      Retroactive prizes for existing work total $75k, with another prize round
                      planned for December 2026. Applications for the next round are due January 31,
                      2027, through Lightcone Commons.
                    </li>
                    <li>
                      In August 2026 the Long-Term Future Fund announced it was closing, and that it
                      would spend down around $2.8m on existing applicants and longtermist projects,
                      primarily through this first round. Lightcone&apos;s launch post puts the LTFF
                      contribution at around $2m; the LTFF&apos;s closure post says Lightcone agreed
                      to waive its 3% platform and 2% evaluator fees on it, and the round one report
                      notes the LTFF&apos;s fund managers waived their own evaluator fees too.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: <A href="https://www.lightconecommons.com/apply">here</A>
                      <ul>
                        <li>
                          They also import applications from grantmaking.ai, Manifund, and LTFF.
                        </li>
                        <li>
                          Evaluators for a coming round can register interest{' '}
                          <A href="https://www.lightconecommons.com/evaluate">here</A>.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Donate: They have no strict requirement, but ask that you assign some
                      non-trivial probability to distributing at least $50k in the coming round;
                      book an onboarding call{' '}
                      <A href="https://calendly.com/oliver-habryka/lightcone-commons-funder-call">
                        here
                      </A>
                      .
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="AI Safety Tactical Opportunities Fund (AISTOF)">
              <ul>
                <li>
                  Background:
                  <ul>
                    <li>Founded by JueYan Zhang (former BlackRock PM) in 2023</li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>A multi-donor fund focused on moving fast to fill time-sensitive gaps.</li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>funds raised: &gt; $30m, per their own description</li>
                    <li>grants made: &gt; 150 since September 2023</li>
                    <li>
                      their <A href="https://manifund.org/JueYan">Manifund account</A>, which is
                      only one of their channels, shows $1.75m across 17 grants in 2025 and $2.83m
                      across 29 grants in 2026; their most recent grant there was a $65,836
                      retroactive award on November 17, 2026
                    </li>
                    <li>
                      Manifund&apos;s <A href="https://trace.manifund.org/orgs/aistof">Trace</A>{' '}
                      database estimates their overall giving at $15.0m in 2025 and $25.0m in 2026,
                      most of it as a lump estimate rather than itemised grants ($47m all-time
                      across 52 records, of which it itemises 9%)
                    </li>
                    <li>
                      they are one of the named backers of the UK AI Security Institute&apos;s{' '}
                      <A href="https://alignmentproject.aisi.gov.uk/about">Alignment Project</A>, a
                      pooled fund of over &pound;27m, alongside Schmidt Sciences, Halcyon Futures,
                      Anthropic, OpenAI, Microsoft, AWS and others; no per-funder amount is
                      published
                    </li>
                    <li>staff: ~1 FTE</li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: there&apos;s no open application, but consider posting a
                      proposal on <A href="https://manifund.org/">Manifund</A>. A site has appeared
                      at aistof.org but as of December 15, 2026 it serves only a &ldquo;Coming
                      Soon&rdquo; placeholder
                    </li>
                    <li>
                      Donate: there&apos;s no formal way to do so, but you could reach out to JueYan
                      on <A href="https://www.linkedin.com/in/jueyan/">LinkedIn</A>
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Schmidt Sciences">
              <ul>
                <li>
                  <A href="https://www.schmidtsciences.org/focus-area-ai/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>Science-focused foundation funded by Eric and Wendy Schmidt.</li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      They fund several different areas of science, focused on academic research.
                      Their broader AI portfolio is more focused on beneficial AI in a broad sense
                      and on accelerating AI capabilities, but they also fund research on AI safety.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations:{' '}
                      <A href="https://www.schmidtsciences.org/new-10-million-ai-safety-science-program-launched-for-foundational-research/">
                        $10m to AI safety in 2025
                      </A>
                    </li>
                    <li>
                      staff: 12 listed under &ldquo;Advanced Compute and Engineering&rdquo;, the
                      renamed AI and Advanced Computing group, on their{' '}
                      <A href="https://www.schmidtsciences.org/team/">team page</A>, mostly not
                      focused on AI safety, estimate 2 in AIS. Michael Belinsky, who led the AI
                      Safety Science program and directed the AI institute, left for the OpenAI
                      Foundation in July 2026, and their site still names no successor: it is the
                      only center group on the team page with no director listed, and Mark Greaves
                      appears under Leadership as a Vice President whose profile describes leading
                      the AI and Advanced Computing Institute in the past tense. Job postings now
                      call it the &ldquo;AI Center&rdquo;.
                    </li>
                    <li>
                      their AI safety work now runs under the &ldquo;Science of Trustworthy
                      AI&rdquo; name; the old AI Safety Science URL is now a dead 404 rather than a
                      redirect. That program also lists an advisory board: Percy Liang, Yonadav
                      Shavit, Ajeya Cotra, JueYan Zhang (who runs AISTOF, above), and Mark Greaves.
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      All three of their 2026 AI safety RFPs have closed — the science of
                      trustworthy AI (May 17), interpretability (May 26), and multi-agent safety
                      (August 9) — and none has announced awardees, so both summer decision windows
                      and the autumn one have passed. The year filter on their awardees directory
                      still stops at 2025, and their{' '}
                      <A href="https://www.schmidtsciences.org/opportunities/">
                        opportunities page
                      </A>{' '}
                      lists two open calls, in research software and carbon satellites, with no AI
                      call among them.
                    </li>
                    <li>
                      Their <A href="https://www.schmidtsciences.org/ai-agents/">AI Agents</A> pilot
                      program, on how multiple agents communicate and coordinate, says to check back
                      for funding opportunities in 2026 and none has appeared. Its first published
                      output is <A href="https://www.schmidtsciences.org/glossogen/">GlossoGen</A>,
                      a September 2026 open-source platform for studying the languages AI agents
                      evolve, framed around keeping agent communication monitorable. No funding
                      figure is attached to either.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding:
                      <ul>
                        <li>
                          Their{' '}
                          <A href="https://schmidtsciences.smapply.io/prog/scaling_ai_safety_for_a_multi_agent_world/">
                            joint RFP on multi-agent safety
                          </A>{' '}
                          with Google DeepMind, ARIA, the Cooperative AI Foundation, and Google.org
                          closed on August 9, 2026 per Schmidt&apos;s own portal, though{' '}
                          <A href="https://deepmind.google/blog/investing-in-multi-agent-ai-safety-research/">
                            Google DeepMind
                          </A>{' '}
                          and the Cooperative AI Foundation both gave the deadline as August 8. The
                          DeepMind announcement is the source for the headline figure of up to $10m
                          across all the funders; awards are tiered at up to $300k (tier 1) and
                          $300k-$1m (tier 2) over 1-2 years. Awardees were due in autumn 2026 and
                          none has been announced; their{' '}
                          <A href="https://www.schmidtsciences.org/multi-agent-ai/">program page</A>{' '}
                          still carries an &ldquo;Apply to the RFP&rdquo; button pointing at the
                          closed portal.
                        </li>
                        <li>
                          They have no AI safety RFP open right now, and otherwise don&apos;t accept
                          unsolicited proposals. Their{' '}
                          <A href="https://www.schmidtsciences.org/ai-interpretability/">
                            interpretability page
                          </A>{' '}
                          no longer points to a future funding round; it now describes a red-team
                          versus blue-team interpretability competition they are running with NDIF
                          and David Bau at Northeastern University, with no application route.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Apply for a job: their{' '}
                      <A href="https://jobs.lever.co/schmidt-entities">job board</A> carries four
                      roles on the AI team — an associate and a fellow in residence in the AI
                      Center, a science associate in AI and Advanced Computing, and a scientific
                      GPU-compute solutions architect. The{' '}
                      <A href="https://jobs.lever.co/schmidt-entities/6bef9879-f540-475e-ad26-5254fa4e1ad7">
                        fellow in residence
                      </A>{' '}
                      posting is for up to three fellows in 2027 at $160k, with &ldquo;trustworthy
                      AI and alignment&rdquo;, &ldquo;AI interpretability&rdquo; and
                      &ldquo;multi-agent systems&rdquo; among the priority domains; review of
                      applications opened on December 15, 2026 and applications in by that date get
                      priority.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="BlueDot Impact">
              <ul>
                <li>
                  <A href="https://bluedot.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Founded in 2022 as an AI safety training organization. They opened
                      applications for their first grant program in November 2025 and started making
                      grants at scale in April 2026.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      They give fast grants to people and projects working in AI safety and
                      biosecurity, aimed at new projects and individuals.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donated: $13.29m across 1,530 grants when checked on December 15, 2026, with
                      $13.11m of it in 2026 — only 65 grants and $179,179 predate the year
                    </li>
                    <li>
                      staff: 22 listed on their <A href="https://bluedot.org/team">team page</A>,
                      five of them in a Grants &amp; Special Projects subteam — including a Head of
                      Grants, a Rapid Grants Lead and a Career Transition Grants Lead — and two
                      Talent Investors. Their <A href="https://bluedot.org/about">about page</A>{' '}
                      says they plan to reach 50 within 12 months
                    </li>
                    <li>
                      funders: Coefficient Giving made them a $25.6m three-year general support
                      grant in 2025; their about page reports $73.5m raised from donors since 2022,
                      $39.0m of it in 2026
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      In a December 2, 2026{' '}
                      <A href="https://blog.bluedot.org/p/on-5m-of-rapid-grants">post</A> their
                      outgoing Rapid Grants lead said the program runs at about $1.5m a month across
                      roughly 290 grants from about 1,650 applications, with a median grant of
                      $1,500, and that around 80 rapid grantees are now working full-time on AI
                      safety. A December 12, 2026{' '}
                      <A href="https://blog.bluedot.org/p/common-reasons-we-reject-rapid-grants">
                        post
                      </A>{' '}
                      reported 2,707 applications reviewed in October and November and 482 approved,
                      about 18%, with approval rates falling from about 26% under $5,000 to about 8%
                      at $15,000 and above.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: they have five grant programs, all open for applications at
                      any time:
                      <ul>
                        <li>
                          <A href="https://bluedot.org/grants/career-transition">
                            Career Transition Grants
                          </A>{' '}
                          of up to $200k, generally starting at $20k and averaging $65k, for people
                          switching to work full-time on AI safety or biosecurity — application: 45
                          minutes, decision time: 12 days on average (the page shows a live average
                          with no as-of date, so it drifts). Coefficient Giving{' '}
                          <A href="https://coefficientgiving.org/funds/global-catastrophic-risks-opportunities/career-development-and-transition-funding/">
                            handed its own career development and transition funding
                          </A>{' '}
                          to BlueDot in September 2026 and now directs applicants here.
                        </li>
                        <li>
                          <A href="https://bluedot.org/grants/rapid">Rapid Grants</A>: up to $20k
                          for AI safety or biosecurity work, including events, community and travel
                          as well as projects — application: about 15 minutes, decision time: 5 days
                          on average. $4.54m across 1,401 grants, median $1,500.
                        </li>
                        <li>
                          <A href="https://bluedot.org/grants/seed">Seed Grants</A> of $20k-$200k
                          over 6-12 months, to get a new AI safety or biosecurity project or
                          organization off the ground — application: about 45 minutes, decision
                          time: 9 days on average. $1.70m across 20 grants. They also offer
                          introductions to follow-on funders including Coefficient Giving and
                          Longview Philanthropy, and can fund for-profits in some cases. Their{' '}
                          <A href="https://bluedot.org/research">Research</A> page lists concrete
                          projects they would like someone to take on with Seed Grant funding; the
                          ten listed are still all biosecurity, with AI safety ones said to be
                          coming.
                        </li>
                        <li>
                          <A href="https://bluedot.org/grants/media">Media Grants</A> of $20k-$200k
                          over 6-12 months for journalists, writers and creators covering AI and
                          biological risks, aimed mainly at US audiences — application: about 30
                          minutes, decision time: 12 days on average. $1.00m across 12 grants.
                        </li>
                        <li>
                          The{' '}
                          <A href="https://bluedot.org/grants/stof">
                            Short Timelines Orientation Fund
                          </A>
                          , mostly $20k-$50k to make and start executing a short-timelines plan,
                          with no prior AI safety experience needed — application: under 20 minutes,
                          decision within 7 working days. $126k across 4 grants. Applications close
                          at the end of 2026.
                        </li>
                        <li>
                          They also run{' '}
                          <A href="https://bluedot.org/programs/incubator-week">Incubator Week</A>,
                          a 5-day expenses-paid program in San Francisco offering up to $200k in
                          funding if they back your pitch, paid within two weeks of good progress.
                          The next round is to be announced and they are taking expressions of
                          interest. Past cohorts total 50 participants and $10m+ in external funding
                          raised.
                        </li>
                        <li>
                          The{' '}
                          <A href="https://bluedot.org/programs/deep-field">
                            Deep Field Fellowship
                          </A>{' '}
                          is eight weeks full-time in San Francisco with flights, housing and food
                          paid, a $10k stipend where visa rules allow, and the offer of a career
                          transition grant of about six months of living costs afterwards. Rounds
                          run through 2027 with rolling deadlines.
                        </li>
                        <li>
                          In October 2026 they and Entrepreneurs First announced{' '}
                          <A href="https://forum.effectivealtruism.org/posts/MNjFfhmPM8zAhRLYQ/fulcrum-a-new-program-for-ai-safety-entrepreneurship">
                            Fulcrum
                          </A>
                          , an AI safety entrepreneurship program starting with a 7-day remote
                          challenge, where people who finish &ldquo;will be considered for grants
                          from BlueDot&rdquo; as well as Entrepreneurs First fellowships and
                          investments. No amounts or deadlines have been published.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Donate: through their <A href="https://bluedot.org/donate">Talent Fund</A>,
                      &ldquo;the pool behind every grant we make,&rdquo; via donor-advised funds,
                      card or wire. Up to 10% of each gift covers running costs and donors have no
                      say over individual grants; they say they aim to make over $100m of grants in
                      2027.
                    </li>
                    <li>
                      Apply for a job: their <A href="https://bluedot.org/careers">careers page</A>{' '}
                      lists seven roles, including a Head of Finance to &ldquo;build the finance
                      function that pays out $100M+ a year, for the fastest grantmaking in AI
                      safety&rdquo;; no grantmaker role is open.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="GTR AI Safety Fund">
              <ul>
                <li>
                  <A href="https://www.gtr-foundation.org/gtr-ai-safety-fund">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      The grant program of the Berlin-based Global Technology Risk Foundation gGmbH,
                      which German tech investor Jan Beckers (founder of BIT Capital) cofounded with
                      his sister Lisa Beckers, its Managing Director, in 2023. On September 14, 2026
                      Beckers{' '}
                      <A href="https://www.gtr-foundation.org/press/german-tech-investor-jan-beckers-commits-eur-50-million-to-reducing-the-risks-of-advanced-ai">
                        committed &euro;50m over three to seven years
                      </A>{' '}
                      and launched the fund. He is also quoted on Astralis&apos;s homepage.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      They fund people rather than set projects: individuals and early-stage
                      organizations at any career stage, with no geographic focus, working on loss
                      of control, cybersecurity, CBRN, power concentration, international agreements
                      and verification, and AI&apos;s gradual effects on human development and
                      social behavior. They offer strategic, operational and network support
                      alongside money. Grantees since 2023 include Apollo Research, the KIRA Center,
                      The AI Whistleblower Initiative, and Safe AI Germany.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>donations: &euro;50m over three to seven years</li>
                    <li>
                      grant sizes: not published; from initial research or compute to multi-year
                      organization building
                    </li>
                    <li>
                      staff: 4 listed — Jan Beckers, Lisa Beckers, an advisor, and a chief of staff
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: they are{' '}
                      <A href="https://www.gtr-foundation.org/gtr-ai-safety-fund#ai-application">
                        not accepting applications
                      </A>{' '}
                      and say they will announce any new application window on the fund page and in
                      their newsletter. They primarily identify candidates through proactive
                      outreach and their network, and aim to give initial feedback — a decision or
                      an invitation to a call — within 21 days. Funding and collaboration enquiries
                      go to <A href="mailto:grants@gtr-foundation.org">grants@gtr-foundation.org</A>
                      .
                    </li>
                    <li>
                      Donate: there is no donation page, but they explicitly invite co-funders. In
                      the launch{' '}
                      <A href="https://www.gtr-foundation.org/press/german-tech-investor-jan-beckers-commits-eur-50-million-to-reducing-the-risks-of-advanced-ai">
                        press release
                      </A>{' '}
                      Managing Director Lisa Beckers said &ldquo;we need more people working on AI
                      safety, and more independent capital to support them... we invite talented
                      individuals and funders alike to join us.&rdquo; Contact{' '}
                      <A href="mailto:info@gtr-foundation.org">info@gtr-foundation.org</A>.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Manifund">
              <ul>
                <li>
                  <A href="https://manifund.org/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>Founded in 2023 by Austin Chen (formerly Manifold Markets).</li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      Manifund is an open platform where everything is public, grants can be turned
                      around in days, and regrantors make independent calls.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      in 2026 so far (through December 15):
                      <ul>
                        <li>$7.59m donated</li>
                        <li>~217 projects funded</li>
                      </ul>
                    </li>
                    <li>$18.3m to 540 projects all-time, $5.64m of it through regrantors</li>
                    <li>grant sizes between $0-$500k</li>
                    <li>staff: ~2 FTE (Austin Chen and Caroline Ellison)</li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: make a public project proposal at{' '}
                      <A href="https://manifund.org/">manifund.org</A>; their funds and open calls
                      are listed at <A href="https://manifund.org/funds">manifund.org/funds</A>.
                      <ul>
                        <li>
                          The <A href="https://manifund.org/funds/sunlight">Sunlight Fund</A>,{' '}
                          <A href="https://manifund.substack.com/p/sunlight-fund-for-fast-ai-safety">
                            announced on November 30, 2026
                          </A>{' '}
                          and run by Austin Chen and Caroline Ellison, makes fast, early-stage AI
                          safety grants of $1k-$50k with decisions in under a week; it has raised
                          $166k and made 13 grants, with $44.6k left to grant.
                        </li>
                        <li>
                          The <A href="https://manifund.org/funds/falcon">Falcon Fund</A>, launched
                          on April 24, 2026 and led by regrantor Marcus Abramovitch, makes grants at
                          the intersection of animal welfare and transformative AI — primarily
                          $25k-$150k, rolling with no deadline, decisions on a one-week timescale.
                          It shows $384k raised, $210k recommended across 5 grants, $174k still
                          available and 48 applications.
                        </li>
                      </ul>
                    </li>
                    <li>
                      Donate: you can donate to projects yourself, or donate to regrantors{' '}
                      <A href="https://manifund.org/about/regranting">here</A>
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="Transformative AI Fund (TAIF), formerly the Long-Term Future Fund (LTFF)">
              <ul>
                <li>
                  <A href="https://funds.effectivealtruism.org/funds/transformative-ai">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      The LTFF started in 2017 as a project of Centre for Effective Altruism. In
                      August 2026 EA Funds{' '}
                      <A href="https://forum.effectivealtruism.org/posts/dtZ9wbKWjtvGWDRJx/closing-the-ltff-spending-down-funds-and-a-new-ai-fund-at-ea">
                        closed the LTFF
                      </A>{' '}
                      and{' '}
                      <A href="https://forum.effectivealtruism.org/posts/dYuNi5Rh68o9YKstg/ea-funds-is-launching-the-transformative-ai-fund">
                        launched the Transformative AI Fund
                      </A>{' '}
                      in its place, with Lowe Lundin as full-time Head of Fund. The LTFF&apos;s
                      outgoing managers said the closure was partly about institutional friction
                      around grants to individuals, for-profits, and policy-adjacent work; several
                      of them plan to keep granting part-time through the AI Risk Mitigation Fund
                      and Lightcone Commons.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      Early-stage grants to individuals, new organizations, and existing
                      organizations with new projects. Primary focus is technical AI safety and AI
                      governance, including post-AGI governance, plus field-building and
                      forecasting.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      the LTFF donated around $5-6m/year through 2024, but only $1.2m in 2025 and
                      $0.69m in 2026 as recorded in the public grants database; EA Funds&apos; own
                      payout chart shows more for 2026, $1.62m across 21 grants
                    </li>
                    <li>
                      number of grants: 100-200/year through 2024, but 20 in 2025 and 13 in 2026 in
                      the public database, which still runs only through 2026 Q2
                    </li>
                    <li>
                      grant size: typically $10k-$150k, rarely above $300k — now TAIF&apos;s stated
                      policy, not just LTFF&apos;s historical pattern
                    </li>
                    <li>
                      staff: 1 full-time (Lowe Lundin), with a second full-time grantmaker hired to
                      start in December 2026; advisors Caleb Parikh and Catherine Low are part-time
                    </li>
                    <li>
                      applications: over 1,400 since the August 2026 launch, of which the fund
                      expects 5% to clear its bar
                    </li>
                    <li>
                      stated response time: 6-8 weeks, though the application form warns that
                      &ldquo;response times are longer than usual at the moment&rdquo; and the fund
                      says it has &ldquo;not yet lived up to our own speed goals&rdquo;
                    </li>
                  </ul>
                </li>
                <li>
                  Recent updates:
                  <ul>
                    <li>
                      No narrative payout report has been posted since the one covering May 2023 to
                      March 2024, and the{' '}
                      <A href="https://funds.effectivealtruism.org/grants">grants database</A> runs
                      only through 2026 Q2. TAIF said at launch that it would publish its first
                      quarterly report before the end of 2026; with two weeks to go, no TAIF grants
                      appear in that database and the fund page lists no payout reports, so four
                      months after launch none of its grantmaking is public.
                    </li>
                    <li>
                      The LTFF is spending down around $3.7m: roughly $2.8m to existing applicants,
                      mostly through the first{' '}
                      <A href="https://www.lightconecommons.com/">Lightcone Commons</A> round, which
                      has now closed, and around $0.9m as a seed grant to TAIF.
                    </li>
                    <li>
                      In November 2026 the fund published its{' '}
                      <A href="https://forum.effectivealtruism.org/posts/rw9JdPpkxtFGzjqhK/transformative-ai-fund-strategy-and-funding-needs-november">
                        strategy and funding needs
                      </A>
                      , its first substantive update since launch: over 1,400 applications received,
                      around 5% expected to clear its bar, and a $15m fundraising target described
                      as a year of grants at current demand.
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: use{' '}
                      <A href="https://av20jp3z.paperform.co/?fund=Transformative%20AI%20Fund">
                        this form
                      </A>
                      ; applications are rolling. The LTFF is no longer taking new applications, and
                      live LTFF applications were imported into the first Lightcone Commons round.
                    </li>
                    <li>
                      Donate: donate to TAIF{' '}
                      <A href="https://www.givingwhatwecan.org/charities/transformative-ai-fund">
                        here
                      </A>
                      ; TAIF is raising $15m, which it says is a year of grants at current demand,
                      against a ~$1m seed grant
                    </li>
                    <li>
                      Apply for a job: CEA&apos;s{' '}
                      <A href="https://jobs.ashbyhq.com/centreforeffectivealtruism">job board</A>{' '}
                      has no TAIF-specific role open, though the application form says the fund is
                      &ldquo;working on increasing capacity by hiring&rdquo;. Head of the EA
                      Infrastructure Fund is its only grantmaking opening.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>

            <Funder title="AI Risk Mitigation Fund (ARM Fund)">
              <ul>
                <li>
                  <A href="https://www.airiskfund.com/">Website</A>
                </li>
                <li>
                  Background:
                  <ul>
                    <li>
                      Launched in December 2023 as a spinout from the LTFF by some of its fund
                      managers, and now a project of Lightcone Infrastructure. Since the first{' '}
                      <A href="https://www.lightconecommons.com/">Lightcone Commons</A> round they
                      grant through it, backing evaluators there rather than choosing grants
                      directly.
                    </li>
                  </ul>
                </li>
                <li>
                  Thesis:
                  <ul>
                    <li>
                      Technical alignment research, AI policy, and building AI safety research
                      capacity, with an explicitly hits-based approach that favors early bets on
                      people and projects.
                    </li>
                  </ul>
                </li>
                <li>
                  By the numbers:
                  <ul>
                    <li>
                      donations: ~$4m since December 2023, per their{' '}
                      <A href="https://www.airiskfund.com/grants">grants page</A>, which itemizes
                      only the November 2026 distribution: 61 grants totalling $1.97m
                    </li>
                    <li>grant sizes: $411 to $683k in November 2026, mostly under $50k</li>
                    <li>
                      staff: 3 part-time{' '}
                      <A href="https://www.airiskfund.com/about">program associates</A> &mdash;
                      Oliver Habryka, Thomas Larsen and Caleb Parikh
                    </li>
                  </ul>
                </li>
                <li>
                  Get involved:
                  <ul>
                    <li>
                      Apply for funding: their{' '}
                      <A href="https://www.airiskfund.com/apply">apply page</A> says they have no
                      set date for open applications and fund opportunities they find themselves;
                      you can pitch a project to info@airiskfund.com. Applying to{' '}
                      <A href="https://www.lightconecommons.com/">Lightcone Commons</A> reaches the
                      evaluators they back.
                    </li>
                    <li>
                      Donate: through their <A href="https://www.airiskfund.com/">website</A>, or{' '}
                      <A href="https://calendly.com/oliver-habryka/ai-risk-mitigation-fund-consultation">
                        book a call
                      </A>{' '}
                      first. Donations go to Lightcone Charities, restricted to the fund, and are
                      granted on the recommendations of the evaluators they back on Lightcone
                      Commons, with 5% overhead.
                    </li>
                  </ul>
                </li>
              </ul>
            </Funder>
          </div>
        </div>

        <CollapsibleSection title="Not included">
          <ul className="space-y-3 text-sm text-gray-600 [&_a]:text-orange-600">
            <li>
              <A href="https://nvidianews.nvidia.com/news/nvidia-commits-250-million-to-advance-uk-agentic-safety-and-security-research-over-the-next-five-years">
                NVIDIA
              </A>
              : On October 13, 2026 they committed compute &ldquo;valued at $250 million&rdquo; over
              five years to UK agentic AI safety and security research.
            </li>
            <li>
              <A href="https://www.mercor.com/careers/1d59ce50-4207-4d95-b7fd-5a01e90b0897/">
                Mercor AI Safety Fund
              </A>
              : Announced September 15, 2026. &ldquo;Mercor is committing $5 million to fund safety
              research. Award size and mix depend on the project,&rdquo; covering researcher hours,
              API costs, conference stipends, and the time of experts from Mercor&apos;s platform.
              Named interest areas are misalignment, sandbox escape, evaluation awareness,
              interpretability, oversight and control, and red-teaming methodology. Applications are
              rolling with no deadline, but eligibility is narrow: applicants must be based in the
              US or UK, and awards go to the researcher&apos;s institution — universities, nonprofit
              research organizations, public benefit corporations, and small startups &ldquo;that do
              not sell AI training data.&rdquo;
            </li>
            <li>
              <A href="https://www.halcyonfutures.org/">Halcyon Futures</A>: A grant-maker,
              incubator and investment firm backing founders in AI safety, cybersecurity and
              biosecurity. Their site lists a portfolio but no programs, amounts or track-record
              figures, and the only route given is email. They also appear as a cofunder of the UK
              AI Security Institute&apos;s Alignment Project.
            </li>
            <li>
              <A href="https://www.navigation.org/">Navigation Fund</A>: Jed McCaleb&apos;s
              foundation. At one point they{' '}
              <A href="https://forum.effectivealtruism.org/posts/NAcN98bACuwcnB32H/the-navigation-fund-launched-is-hiring-a-program-officer-to">
                announced
              </A>{' '}
              they were giving $20m/year to AI safety, but this seems to have not materialized and
              it&apos;s now gone from their website.
            </li>
            <li>
              <A href="https://futureoflife.org/">FLI</A>: Their 2025 grants page, published in July
              2026, lists eight grants totalling $7.08m, led by $2.3m to the Center for AI Risk
              Management &amp; Alignment and $1.95m to IASEAI, with $1m to HITRECORD and the
              remaining five ranging from $129k to $550k. Their{' '}
              <A href="https://futureoflife.org/grant-program/phd-fellowships/">PhD fellowship</A>{' '}
              is paused — they aren&apos;t accepting applications while they reassess the program,
              and have no timeline to share. Their one open program is the{' '}
              <A href="https://futureoflife.org/project/digital-media-accelerator/">
                Digital Media Accelerator
              </A>
              , which funds AI safety content creators through a form that is continuously open — it
              publishes no deadline and no grant sizes. A September 2026 update to that page says
              they are prioritizing content on the AI industry&apos;s &ldquo;race-to-replace,&rdquo;
              escalating harms from advanced systems, and loss-of-control risk, and warns that
              &ldquo;review timelines for applications are longer than normal at the moment.&rdquo;
              Their grantmaking page otherwise lists no open programs and says they do not accept
              unsolicited requests.
            </li>
            <li>
              <A href="https://www.frontiermodelforum.org/ai-safety-fund/">
                Frontier Model Forum AI Safety Fund
              </A>
              : It was established in October 2023 as a &ldquo;$10 million+&rdquo; initiative. Most
              of this was distributed in 2024 and 2025 — their most recent grantees were announced
              in December 2025, and there have been no 2026 grantees or news — and they now appear
              to be winding down, saying their remaining funds &ldquo;will be used to support
              narrowly-scoped research projects that target urgent bottlenecks.&rdquo; The fund was
              initially administered by the Meridian Institute, and the Forum has managed it
              directly since Meridian announced in June 2025 that it was closing.
            </li>
            <li>
              <A href="https://foresight.org/grants/ai-science-safety-nodes-rfp/">
                Foresight AI for Science &amp; Safety Nodes RFP
              </A>
              : The Nodes RFP is the whole of their current AI offering. It closed on October 31,
              2026 at 23:59 PDT; no results, extension or new round have been posted, and review
              takes about three months after the deadline. It funded work on local compute,
              coordination and accountability, and AI-first science, &ldquo;typically $30,000 –
              $100,000 for this RFP but larger amounts are possible for the right project&rdquo;,
              with overhead capped at 10%. All funded work must be open-sourced. They strongly
              prefer applicants who will be in-person members of their SF or Berlin hubs; they have
              also added a community xNode in Cape Town.
            </li>
            <li>
              <A href="https://astera.org/ai-safety/">Astera</A>: Their webpage mentions that
              they&apos;re primarily backing <A href="https://www.simplexaisafety.com/">Simplex</A>.
            </li>
            <li>
              <A href="https://www.grantmaking.ai/">grantmaking.ai</A>: New initiative housed under
              Manifund, with an initial $1m funded by Anton Makiievskyi, see{' '}
              <A href="https://www.lesswrong.com/posts/hDQZZzYkcipgaZfxy/usd1m-ai-x-risk-grant-round-is-live-on-grantmaking-ai-apply">
                launch post
              </A>
              . That round closed in July 2026; per their{' '}
              <A href="https://app.grantmaking.ai/results/launch">results page</A>, all $1m was
              distributed to 33 projects out of 581 applications, averaging $30,303, with 91
              reviewer-endorsed and 143 screened out. They published a{' '}
              <A href="https://grantmaking.substack.com/p/grantmakingai-launch-round-retrospective">
                retrospective
              </A>{' '}
              on August 14, 2026 saying they have &ldquo;many ideas for the future&rdquo; but that
              plans will take time to finalize. No second round has been announced.
            </li>
            <li>
              <A href="https://www.darpa.mil/research/programs/si-forge">SI Forge</A>: A joint
              DARPA/NSF program, working with CAISSI at NIST, funding university-led research on AI
              interpretability, control, robustness and assurance; DARPA renamed it from AI Forge in
              November 2026. Its{' '}
              <A href="https://siforge.govsignals.ai/">Cycle 2 Request for Abstracts</A> closed to
              US universities on November 6, 2026 — up to 15 universities get up to $1.5m each over
              at most 12 months — and no awards or Cycle 3 have been posted.
            </li>
            <li>
              <A href="https://www.iliad.ac/funding">ILIAD</A>: They fund &ldquo;ambitious research
              organizations and projects that can raise the scientific standard of foundational AI
              alignment,&rdquo; including individual researchers outside conventional academic
              pathways. As of December 15, 2026 their funding page lists only a rolling{' '}
              <A href="https://www.iliad.ac/opportunity/open-call-fund-your-bet">
                open call for research projects
              </A>{' '}
              — the earlier request for proposals on epistemics-raising projects and theory-driven
              research on ReLU networks is no longer posted — and they still don&apos;t publish
              grant sizes or deadlines. Support may also be non-financial (research advice and
              feedback, connections to collaborators, help developing a research plan, operational
              or organizational support). Note that the funding page&apos;s own &ldquo;Read full
              call&rdquo; link 404s; the working call page is linked above.
            </li>
          </ul>
        </CollapsibleSection>

        <CollapsibleSection title="Notes">
          <ol className="list-decimal space-y-2 pl-6 text-sm text-gray-500 [&_a]:break-all [&_a]:text-orange-600">
            {NOTES.map((note, i) => (
              <li key={i} id={`note-${i + 1}`} className="scroll-mt-4 target:text-gray-900">
                {note.node}
              </li>
            ))}
          </ol>
        </CollapsibleSection>

        <h2 className="mb-4 mt-12 text-2xl font-bold text-gray-900">Other resources</h2>
        <p className="text-sm text-gray-600 [&_a]:text-orange-600">
          See another database of AIS funding at{' '}
          <A href="https://aisafety.com/funding">https://aisafety.com/funding</A>
          &nbsp;and subscribe to their newsletter at{' '}
          <A href="https://aisafety.com/newsletter/funding">
            https://aisafety.com/newsletter/funding
          </A>
          .
        </p>
        <p className="mt-3 text-sm text-gray-600 [&_a]:text-orange-600">
          Manifund also launched <A href="https://trace.manifund.org">Trace</A> in August 2026, a
          database tracking $3.6b of AI safety funding across 5,200+ grants and 800+ funders as of
          December 15, 2026, with dated grants going back to 2007.
        </p>
      </div>
    </div>
  )
}
