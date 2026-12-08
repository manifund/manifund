# Orgs

Pages about organizations donors might give to (`/orgs/<slug>`), whether or not anyone from the org uses Manifund.
The plan and the data model's reasoning: `docs/plans/org-profiles-2026-10-06.md`.

## What org pages are for

- **Somewhere to give.** A donor can give to an org from the page: through its project on Manifund, or on the
  org's own site.
- **Something to read first.** What the org does, who funds it and how much, who works there.
- **What others think.** Reviews from the community, next to reviews published elsewhere.

## How it's built

- **`public.orgs`** is what Manifund says about an org: name, summary, about text, legal identity, links. Written
  by the service role only (by hand, or `bun scripts/seed-orgs.ts` from `scripts/orgs-seed.ts`).
- **`trace.*`** is what public sources say: grants, team, reviews published elsewhere. The page reads it live
  through `orgs.trace_slug`; nothing is copied.
- **`org_projects`** links an org to its Manifund projects.
- **Reviews are comments** with the org as their target (`comments.org_id`), so posting, editing, moderation,
  reports and reactions are the comment rules (`docs/product/comments/README.md`).
- **One long page** with a bar that jumps between its sections, and a right rail (donate, facts) that joins the
  column on narrow screens.

## Rules

- **O1** Everyone can read every org page; a slug with no org is a 404.
- **O16** A hidden org (`orgs.hidden`) is in neither the directory nor reachable at its address, which is a 404
  like a slug with no org. Its row, links and reviews are kept.
- **O2** Donating to an org is donating to its project that is open for funding (a proposal, or an active project short
  of its funding goal; a fully funded one is done fundraising): an
  offer for a proposal, a donation for an active one, from the donor's balance, or from a fund they can give as (a
  fund's admin, or a Community Choice participant: F2, F14 in `docs/product/funds/README.md`). With several open
  projects, the oldest is offered. With none of its own, the page links to the org's own donation page if it has one,
  and below it offers a pledge (O17); otherwise it offers nothing.
- **O3** A section shows only when there's something in it: funding needs grants in Trace, proposals need a linked
  project, team needs people in Trace. Hidden and draft projects are never listed.
- **O4** Funding totals are a plain sum of the grants Trace has for the org (as on the org's Trace page), all time.
  The chart covers the last ten years with a grant; the four largest funders are named and the rest share one
  series. Trace's rows for unnamed money ("Unknown Donors") count in totals but are never a named funder.
- **O5** Anyone signed in can review an org or reply to a review; reviews are plain comments. Nobody is notified of
  a new review (an org page has no owner yet); replies and mentions notify as usual.
- **O6** Reviews have no star rating: ratings aren't stored yet, so no review, org page or card shows stars or an
  average. The display for them (stars on a review, the average and distribution, the card's figure) is built
  and switched off (`STAR_RATINGS` in `app/orgs/rating.ts`). Once on, a review without a rating, which is every
  review written before ratings exist, still shows no stars and doesn't count towards the average.
- **O7** Reviews published elsewhere (from Trace) sit in the same list as the community's, newest first, with
  their author, where they were published, an "External" badge and a link to the original; their first
  three lines show, the rest on click.
- **O15** Trace also collects what people wrote about the org in comments on Manifund projects. Those show as
  the community's, not as published elsewhere: the name links to the person's Manifund profile, with "Regrantor"
  and what they gave where that applies, the project they commented on, and no line naming the project in the
  text. Several comments by one person are one review.
- **O8** Reviewers who donated to any of the org's projects are tagged with what they gave.
- **O9** (retired) The list is not filtered by who wrote the review.

### Pledges to orgs without a fundraiser

- **O17** An org with no open project of its own shows, below the link to its own donation page, "Pledge funds on
  Manifund to <org>", saying the org hasn't created a Manifund profile and that if we're able we'll pass pledged
  funds along. It opens the same form as O2, from the donor's balance or a fund they can give as. A pledge is an
  offer on the org's placeholder project (O18), with the usual offer checks. Only orgs with a donation page of
  their own take pledges (without one, they may not take general donations), and not those we've turned pledges
  off for (`NO_PLEDGES` in `utils/org-pledge.ts`): METR, which doesn't accept donations from AI company employees,
  who fund Community Choice; Secure AI Project and Foundation for Secure AI, which only accept donations from US
  citizens and permanent residents.
- **O18** The first pledge to an org creates its placeholder: one grant proposal per org (slug `org-<org slug>`), owned
  by the shared `unclaimed-orgs` profile (shown as "Manifund placeholder", with Manifund's logo and the official
  Manifund badge), linked to the org, with a $500 minimum, a $1M goal, and its name, summary,
  website link, about text (or summary) and city from the org page. Its close date is a year out: if pledges are under the minimum then, it
  closes like any proposal (P7) and they're released; if they reach it, it stays open until claimed or approved
  (O22). Code: `lib/org-pledge.ts`.
- **O19** The first paragraph of a placeholder's text says Manifund set the page up for pledges to the org, that
  someone who works there can email to claim it, and that otherwise we plan to donate the funds through normal
  channels (in the text, not a banner: readers skip banners). The org's about text after the website link is
  labeled "AI-written description:". The page shows no funding requirements and no Pangram flag. Beyond that,
  pages and forms promise nothing about when or how pledged funds reach the org. Nothing is charged until an admin
  approves it (O22) or someone from the org claims it and it activates as their fundraiser (O20).
- **O20** Someone from the org claims the placeholder by email; an admin moves it to their profile
  (`bun scripts/claim-org-placeholder.ts`). From then it's their fundraiser (O2), with its pledges, and goes through
  the usual agreement, approval and activation. An approved placeholder (O22) can't be claimed.
- **O22** An admin can approve a placeholder without a grant agreement: once its pledges reach the minimum,
  approving it activates it as usual (each offer checked against its donor's balance, then paid), into the
  unclaimed account. Donors are told Manifund will donate the funds to the org through normal channels; the
  unclaimed account gets no emails and owes no progress updates. Manifund then pays the org outside Manifund, and
  an admin records each payment from the placeholder's page ("Record payment", up to what it still holds for that
  org): a withdrawal from the unclaimed account tagged with the placeholder, since one account holds every org's
  money. Its text then says Manifund donates the funds to the org and how much it has passed on. Further gifts,
  on its page or the org page, are donations to an active project. Code: `utils/activate-project.ts`,
  `app/api/record-placeholder-payout/route.ts`.

### The directory (`/orgs`)

Design reference: the Claude Design handoff (the "Right rail" layout, and "Tabs + refine" as its narrow form), kept
locally in `temp/design_handoff_orgs/`, not in the repo.

- **O10** Every org is listed as a card: logo, name, legal type and city, summary, cause and focus tags, and three
  figures: all-time funding from Trace with a bar per year for the last five, headcount from Trace, and the number
  of reviews (the community's and those published elsewhere) with no rating (O6). A figure with no
  data shows a dash.
- **O11** The list filters by search (name, summary, cause, focus), one cause, any of several focuses and any of
  several legal types. Groups combine with "and". Only causes, focuses and legal types that some org has are
  offered. The filters and the sort are kept in the address.
- **O12** Each cause shows how many orgs picking it would list, given the other filters.
- **O13** Sorts: most funded (the default), most reviewed, largest team, A–Z.
- **O14** An org's cause, focus and legal type are set by hand (`scripts/orgs-seed.ts`); legal fields only where a
  public record confirms them. Its donation link is its own donation page, or the every.org page its site links
  to.
- **O21** When a search lists no org, the page suggests up to six orgs from Trace whose name contains the search text
  (organizations and funds, not individuals; none that already has an org page, hidden or not), most funded first,
  with their website and tracked funding. Trace has no cause, focus or legal type, so only the search text is
  matched. Each has "Request to add": signed in, it emails the team who asked and links to the org on Trace;
  signed out, it asks you to sign in. Code: `lib/org-requests.ts`.

## Decisions

| Date       | Decided by | Decision                                                                                                                                                   | Why                                                                                   |
| ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 2026-10-07 | Austin     | Donations go through a project: one general fundraiser project per org we handle donations for (O2)                                                        | No new way for money to move; orgs need no account                                    |
| 2026-10-07 | Austin     | Reviews laid out as in the mockup (stars, distribution, filters), every review counted as five stars for now; ratings come to the schema later (O6, O9)    | See the design with real reviews before deciding how ratings work                     |
| 2026-10-07 | Austin     | Org pages keep the site sidebar; the main column is wider, into the space beside the sidebar, to fit the right rail                                        | Stay inside the app                                                                   |
| 2026-10-07 | Austin     | Founded year, city and sources are columns on `orgs`                                                                                                       |                                                                                       |
| 2026-10-07 | Austin     | Cause (one) and focus (several) are columns on `orgs`, from fixed lists in the code, separate from projects' causes                                        | The directory filters by them; Trace's cause areas are per grant and too many per org |
| 2026-10-07 | Austin     | The directory leaves out Manifund's verdict and its "has a Manifund review" filter, and the "highest rated" sort                                           | No Manifund reviews or stored ratings yet                                             |
| 2026-10-07 | Austin     | Orgs can be hidden with a flag (O16); Tarbell and Humans First are, for now                                                                                |                                                                                       |
| 2026-10-07 | Austin     | No stars until ratings are stored: the placeholder five stars are gone, and the star display stays in the code behind a flag (O6)                          | Old reviews shouldn't look rated; ratings for new reviews may come in a later PR      |
| 2026-10-07 | Austin     | The reviews list has no filter chips (all, donors, staff, peers) (O9)                                                                                      |                                                                                       |
| 2026-10-07 | Austin     | "Suggest an edit" and "Claim this page" email the team                                                                                                     | Claiming is a later feature                                                           |
| 2026-12-01 | Caroline   | Orgs without a fundraiser take pledges: offers on a placeholder proposal owned by an unclaimed profile, $500 min, $1M goal (O17–O20)                       | Donors can give to orgs not on Manifund yet; a reason for them to claim               |
| 2026-12-02 | Caroline   | Placeholders look official: "Manifund placeholder" with Manifund's logo and badge; the claim notice is the text's first paragraph, not a banner (O18, O19) | Auto-made pages looked suspicious; banners get skipped                                |
| 2026-12-08 | Caroline   | Admins can approve a placeholder without an agreement, pay the org through normal channels and record it; one shared unclaimed account (O22)               | Pledges reach orgs that never claim their page (first: Eric Neyman's to METR)         |

## Open questions

- **Ratings**: stored per review? Who may rate (donors, staff, peers), and is a rating required?
- **Manifund's own in-depth reviews** (scorecard, case for and against): designed, not built; nowhere to store
  them yet.
- **Which project is featured** when an org has several open ones (O2 picks the oldest).
- **The unnamed-money estimate** can dominate an org's total (most of METR's); whether to show it apart.

## Later

- A Manifund verdict on cards, with its filter; sorting by rating.
- Orgs claiming their page; orgs sharing applications they sent elsewhere.
- `/orgs` is in the desktop sidebar but not in the phone's bottom bar, which is full.

## Tests

- **Logic**: O4 (`tests/unit/org-funding.test.ts`), O11 and O12 (`tests/unit/org-directory.test.ts`). The rest has
  no tests yet.
