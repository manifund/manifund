# Updating the AIS Funder Bulletin

This doc is for anyone (human or AI agent) refreshing the funder bulletin at
https://manifund.org/ais-funder-bulletin. All content lives in one file:
`app/ais-funder-bulletin/page.tsx`. There is no database or CMS — edit the
file, open a PR, and merging deploys it.

## File map

- `LAST_UPDATED` (near the top) — display string like `'July 28, 2026'`.
  Bump it whenever you change any content.
- `AT_A_GLANCE: Row[]` — the summary table. Each row: `name`, `href`,
  `donated2025`, `grants2025`, `expected2026` (each a `Cell`), `fte`, and
  booleans `generalApps` / `openRfps` / `donations`. Keep rows sorted by
  `expected2026`, largest first; re-sort if a figure changes.
- `NOTES` — the footnotes, rendered as an ordered list in the "Notes" section.
  Number them in order of first appearance in the table; renumber after a re-sort.
- `<Funder title="...">` sections — one collapsible profile per funder, each
  with the same nested-list structure: Website / Background / Thesis /
  By the numbers / Recent updates / Get involved. Keep profiles in the same
  order as the table rows.
- "Not included" section — funders deliberately excluded. Describe them; don't
  explain why they are excluded.
- "Other resources" — external links. Keep the Trace figures rounded
  ($3.5b, 4,900+ grants, 800+ funders); only change them when the rounded
  value changes, never swap in exact counts. Just bump the as-of date.

## Gotchas

- **Footnote coupling:** a `Cell` is `{ v: string; n?: number }` where `n` is a
  **1-based index into `NOTES`** (rendered as `NOTES[n - 1]`). If you insert or
  remove a note, every later `n` in `AT_A_GLANCE` shifts — renumber them.
- **Duplicated note text:** each `NOTES` entry has both a JSX `node` (rendered
  in the Notes section) and a plain-text `text` (the hover tooltip on the
  superscript marker). Keep the two in sync when editing a note.
- **Conventions:** dollar figures are short strings like `'$400M'` / `'$1B'`;
  unknown values are `'—'`; always state years explicitly in prose (e.g.
  "in 2025", not "last year").

- **Sites that block automated fetches:** `coefficientgiving.org` returns HTTP 403 to
  scripted clients (Cloudflare), and `mercor.com` does the same; `forum.effectivealtruism.org`
  and `lesswrong.com` rate-limit with 429. None of these is a dead link. Forum posts can be
  read through the `ea.greaterwrong.com` / `greaterwrong.com` mirrors. For Coefficient's grant
  figures, use Trace: `data/coefficient-grants.json` in https://github.com/manifund/trace
  is a weekly copy of the public Algolia index behind the fund pages' grant lists, one entry
  per grant with `areas`, `year` and `amount`. Count entries whose `areas` include
  "Navigating Transformative AI" or "Global Catastrophic Risks Opportunities", grouped by
  `year`; this reproduces the fund pages' year filter. Don't use the totals on
  trace.manifund.org itself: they split multi-year grants across years and file each grant
  under its first area only. Trace's `scripts/fetch-coefficient.ts` shows how to query the
  live index if the copy is stale.

## Writing style

The bulletin is an overview, not a research report. Readers who want detail
can follow the links to funders' own sites. Research thoroughly, but write
briefly:

- **Concision beats completeness.** Each funder entry and "Not included"
  item should be a few sentences: what they fund, how much, and how to apply
  or get involved. Cut anything a reader wouldn't need to decide whether to
  look further.
- **Don't narrate changes.** Describe the current state, not what changed
  since the last check ("the site was rebuilt", "was $1m", "grew by 181
  grants in two weeks"). Change history belongs in the PR body's research log.
- **Skip fine print**: contract and licensing terms, administrative details
  (who runs the portal, notice numbers), sub-allocations, delivery
  mechanisms, and caveats about where a figure was sourced. Put sourcing
  caveats in a footnote only if a reader would otherwise be misled.
- **Don't explain classification decisions** (why something is or isn't
  counted in the table).
- **Verifying a sentence doesn't mean expanding it.** If an existing
  sentence is still accurate, leave it as is; if new information is minor,
  leave it out. A refresh may make the page shorter.

## Research process

Be thorough. The expectation is that **every figure and claim on
the page gets re-verified on every refresh**, not just skimmed for obvious
staleness. Thorough research should show up in the PR's research log, not as
longer prose on the page (see Writing style). Do several distinct searches per
funder (their site, public grants database, blog/newsroom, careers page, plus
news and community sources like the EA Forum and LessWrong).

For each funder:

- **Confirm it still exists in its current form.** Check for renames,
  mergers, shutdowns, and successor funds. If a funder has been replaced,
  update everything — At-a-glance row, profile section, footnotes — to
  reflect the successor, and note the transition in the profile.
- **Re-verify every "By the numbers" figure and At-a-glance cell**, including
  current-year grant counts and totals from public grants databases. Add
  current-year figures where they exist (e.g. "N grants so far in 2026"),
  and update footnotes to match what the source now shows.
- **Keep At-a-glance booleans (`generalApps` / `openRfps` / `donations`) in
  sync with the profile text.** If an RFP closes or applications open, flip
  the flag and update the prose in the same PR.
- **For any time-sensitive opportunity whose date has passed**, use the link
  or a search to confirm whether the deadline was extended. If extended,
  update the date; if truly passed, reword to the durable state — e.g. an
  expired RFP becomes "They post periodic RFPs, but otherwise don't accept
  unsolicited proposals."
- **Click every link on the page** to verify it still exists and says what is
  claimed.
- **Make changes consistently in both the At-a-glance table and the funder
  profiles** whenever both apply.
- **Keep At-a-glance dollar figures coarse.** The table is a rough summary, so
  round every dollar cell, exact or estimated, to the nearest million (e.g.
  $45.1M → $45M, $8.44M → $8M). Use one decimal only below $2M (e.g. $0.2M,
  $1.2M). Put the precise figure in the footnote. Don't change a cell just
  because the underlying figure moved within its rounding.
- Refresh "Recent updates" bullets with notable grants or announcements, and
  "Get involved" with current job openings. Keep only updates from roughly the
  last month; delete older bullets, and drop the "Recent updates" section
  entirely when a funder has nothing new. Keep it short: skip details that
  aren't relevant to AI safety, such as roles closed or programs outside AI
  safety.

Also consider whether significant new information has come out about anything
in the "Not included" section.

Funder list with primary URLs (update this list too if funders change):

- Coefficient Giving — https://coefficientgiving.org/ (grants: https://coefficientgiving.org/funds)
  (we look at only the Transformative AI and GCR Opportunities Funds)
- Longview Philanthropy — https://www.longview.org/
  (see footnotes on how to estimate money moved to AI in 2026)
- OpenAI Foundation — https://openaifoundation.org/
- Macroscopic — https://macroscopic.org/
- Survival and Flourishing Fund (SFF) — https://survivalandflourishing.fund/
- Lightcone Commons — https://www.lightconecommons.com/
- Schmidt Sciences — https://www.schmidtsciences.org/focus-area-ai/
- AI Safety Tactical Opportunities Fund (AISTOF) — no website; search for news
- Manifund — https://manifund.org/
  (you can get the exact funding numbers from https://manifund.org/about)
- BlueDot Impact — https://bluedot.org/
- Long-Term Future Fund (LTFF) — https://funds.effectivealtruism.org/funds/far-future
- AI Risk Mitigation Fund (ARM Fund) — https://www.airiskfund.com/ (grants: https://www.airiskfund.com/grants;
  count only the grants tagged with a distribution month, not the older LTFF examples listed alongside)

## Editing rules

- Only change facts you can back with a citable source; put the source URL
  next to each change in the PR body.
- If you can't verify a figure after genuinely trying, leave it alone.
- The PR body should also include a short per-funder research log: what was
  checked and what was found, including funders where nothing changed.
- Update `LAST_UPDATED` if and only if you changed content.
- If nothing material has changed, make no edits and open no PR.

## Verification

`bun install && bun run build` must pass before opening a PR.
