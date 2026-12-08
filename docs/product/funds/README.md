# Funds

A fund is a pot of money on Manifund that a few people grant from together: donors give to it, its admins give
from it to projects. One page (`/funds/<username>`) shows what it is, what it has raised and
given, and how to donate.

Falcon Fund predates this: it raised through a project owned by a shared login until December 2026, when its profile
became a fund (`@falcon`, at `/funds/falcon`) with Marcus Abramovitch as its admin (F17).

## How it's built

- **A fund is a profile** with `type = 'fund'`. It has no login; nobody signs in as it.
- **`fund_admins`** (fund, person) lists who may give from it. Written by the service role only, by hand.
- **Giving as the fund** goes through the same routes as giving as yourself (`/api/place-bid`, `/api/transfer-money`),
  which check `fund_admins` and then write with the fund as the giver.
- **Applications** are projects tagged with a cause whose `fund_id` is the fund (a "prize" cause, chosen on the
  create form).

## Rules

- **F1** A fund's page is at `/funds/<username>` (Sunlight Fund is `@sunlight`, at `/funds/sunlight`). `/<username>`
  redirects there; a username that isn't a fund's shows that profile as usual.
- **F2** Only a fund's admins give from it: from any project's donate box, or an org page's (O2), by choosing "Give as
  <fund>". It's an offer on a proposal or a donation on an active project, with the same limits as anyone's, checked
  against the fund's balance. Site admins aren't fund admins unless listed.
- **F3** Donations to a fund (from a balance, by card or by wire) are grantable charity balance, never withdrawable.
- **F4** The page's figures: **raised** is every dollar given to the fund; **recommended** is every dollar it has given
  out (project donations and profile donations) plus its pending offers; **available to grant** is its balance less its pending offers,
  never shown below $0 (ACX Grants paid grants with money that never came through Manifund).
- **F5** The page opens with a cover (the fund's image, else its avatar) carrying its name, one-line mission and admins.
  A sticky bar jumps between its sections, and a link to one (`#grants`) opens there: **About** (a written section for Sunlight Fund, else the long description),
  **Grants** (newest first: each grant with an admin's comment (F11) as that comment in full, tagged "$10k to <recipient>
  for <project>" and linking to it on the project; then a card for each other project it paid or offered, topped by
  what the fund granted and offered; then rows for grants to people), **Applications** (when the fund has a cause, and not for Sunlight Fund, which considers any public proposal) and **Donations** (who
  gave to the fund). Beside them: the figures (F4), the donate box and the fund's facts. Cover, mission and facts live
  in `app/funds/fund-pages.ts`.
- **F6** Applications are the projects tagged with any of the fund's causes, hidden and draft ones left out. While a
  cause is open, "Start an application" opens the create form with it chosen. The cause's own page links to the fund.
- **F7** Funds and their admins are created by hand (`scripts/create-fund.ts`).
- **F8** A fund's admins can withdraw its pending offers from the project's Offers tab, as anyone withdraws their own
  (`/api/withdraw-fund-bid`, which checks `fund_admins`).
- **F9** A donation to a fund, from a balance or by card, notifies each of its admins in-app and by email right away
  (`donation_to_your_fund`, essential like other money to you).
- **F10** `/funds` lists every fund as a card, newest first, with no page title: cover, name, mission, admins, raised,
  recommended and grant count, and whether it's taking applications. Below the funds (`/funds#causes`, where `/causes`
  redirects) are the causes as small tiles (image, title, projects not counting hidden ones and drafts), each linking
  to `/causes/<slug>`: **Open calls** (open programs), **Causes** (every topic, most projects first) and **Past
  programs** (funds marked `past` in `fund-pages.ts`, like the Regranting Fund, then closed programs with any projects,
  most recent project first). Funds, not Categories, is in the sidebar
  and the phone's bottom bar (2026-12-03, Austin: one place to find where to give).
- **F11** A fund's comment on a grant is the first top-level comment by one of its admins on the project, from a day
  before the fund's first offer or donation there (nothing in the data links the two). On the fund page, the grant shows as that
  comment (F5); on the project page, the comment is tagged "donated $10k through <fund>" (or "offering $10k through
  <fund>"), linking to the fund's page, instead of the admin's own giving.
- **F12** A link to a fund's page unfurls as a card drawn like its cover (F5): cover, name, mission, admins, its first two
  facts and whether it's taking applications. Without a cover image the card falls back to the cover's gradient.
- **F17** Falcon Fund's old fundraising project (`/projects/falcon-fund`) is complete; its donors, comments and
  donations stay, and what it raised counts as the fund's (F4). Its funding card sends donors to the fund page
  (`FUND_LEGACY_PROJECTS` in `utils/funds.ts`), and `/falcon-fund` redirects there. Falcon holds only donors' money, so
  its offers must be covered by its balance when a proposal activates, unlike the team-run funds that may go negative
  (`BALANCE_CHECKED_FUNDS`).
- **F43** `/finances` lists funds in the user balances table and counts them in its total: money a fund holds is owed
  to grantees like a user's balance, though funds have no login and so aren't users. ACX Grants is left out; its
  balance is negative (F4).

### Community Choice 2026: giving

Community Choice is a fund, `@community-choice`, that hundreds of people give from, each up to an allowance they
claim by self-attested roles. It ran first in 2024 as the "EA Community Choice" cause, whose page
(`/causes/ea-community-choice`) and data stay as they were; its matching account is now `@community-choice-2024`.

- **F13** Every figure and date for the round is in `utils/community-choice.ts`: the fund's username, start and end
  (the end of Dec 8 anywhere on Earth, 2026-12-09 12:00 UTC), the $100k cap, $50 per role, the $100 Reviewer bonus,
  the 250-word threshold and the role list. The 2024 page's Participants tab reads `profile_roles_2024`, a copy of
  `profile_roles` frozen before 2026's claims.
- **F14** An allowance holder (someone with an unrevoked row in `fund_allowances`) can give as the fund from any
  project's donate box, or an org page's (which gives to the org's project, O2), which starts on the fund while they
  have money left and shows what's left and the deadline, with presets of $50, $100, $200 and $500. They can give only to a project (a proposal's offer or an
  active project's donation, with the usual limits), only while the round is open, and only up to what's left: their
  unrevoked allowances, less the fund's donations and pending offers they directed. A declined or withdrawn offer stops
  counting, so they can give it again while the round is open; after it, the money stays with the fund. Transfers to a
  profile are refused. They can withdraw their own pending offers, not other people's. Fund admins keep F2 and F8, with
  no limit. All of it is checked on the server (`place-bid`, `transfer-money`, `withdraw-fund-bid`, via `getFundGiver`
  in `db/fund-allowance.ts`).
- **F15** Allowances are inserted only through `claim_fund_allowance`, which checks the cap and inserts under a lock,
  so simultaneous claims can't overshoot it. One allowance per person per reason (`roles`, `reviewer`).
- **F16** A fund's offer or donation records who directed it (`actor_id`, on bids and txns; an offer's carries over to
  the donation it becomes). Everywhere it's shown it reads "Alice via Community Choice", tagged "own project" when
  Alice created the project: the project's Offers and Donations, the recipient's email, and the email to Alice's
  followers. F11 uses it: a gift with an actor matches that person's comment, not the admins'.

### Claiming a Community Choice allowance

- **F20** People claim at `/edit-profile/roles`. A signed-out visitor is sent to sign in and comes back there. Each
  person claims their roles allowance once (`/api/community-choice/claim`); a second claim is refused, though they
  can change their roles afterwards (F26).
- **F21** The allowance is $50 per role (`CC_ROLES`), worked out on the server from the answers and the account's
  creation date; the total shown while ticking is display only. Member is automatic. Donor is a tick. Organizer,
  Scholar, Volunteer, Worker and Senior are a tick plus one line saying what it is, which can't be empty. Insider is
  automatic for accounts made before the round (`CC_INSIDER_BEFORE`) and can't be ticked.
- **F22** Claims are taken only while the round is open (`isRoundOpen`); before or after, the page and the route
  say when it opens or that it closed, with the date.
- **F23** Claims are first come, first served up to the round's cap (`CC_CAP`, reviewer bonuses included). A claim
  that would go over is refused with "The round is full", and the waitlist link once there is one.
- **F24** A claim also writes the person's `profile_roles` row (insider as worked out in F21), replacing what was
  there. The form starts from that row, so 2024 claimants see their 2024 answers (the 2024 page reads the frozen
  `profile_roles_2024`).
- **F25** Once claimed, the page shows the claim instead of the form: what was claimed for roles (and a Reviewer
  bonus, if credited), what's been given or offered, what's left (F14), the deadline, the roles, and links to
  browse proposals, `/orgs` and the round's page. The Reviewer bonus isn't claimed here: the page describes it and
  says it's credited for a review written during the round.
- **F26** While the round is open, someone who has claimed can edit their roles from the claimed page, in the same
  form starting from their answers (`PUT /api/community-choice/claim`). The amount is worked out again as in F21 and
  replaces their roles allowance, up or down; `profile_roles` is rewritten as in F24. A raise is checked against the
  cap under the claim lock (`update_fund_allowance`) and refused with "The round is full" when it doesn't fit. The
  new total, with any Reviewer bonus, can't fall below what they've given and offered already. A revoked allowance
  (F42) can't be edited. Each edit keeps the previous amount, roles and answers in the allowance's `details.edits`.

### The Community Choice round page

- **F30** `/funds/community-choice` is the fund page (F5) of `@community-choice`, with the round's sections (About
  first, then Projects, Gifts, Reviews, Participants, Pool) in place of About, Grants and Applications
  (`isCommunityChoiceFund` in `db/community-choice.ts` decides; the sections live in
  `app/funds/[username]/community-choice.tsx`). Its cover (rehosted in Supabase storage), mission and facts are in
  `fund-pages.ts`; it hides "Run by" on the cover, the `/funds` card and the preview card (`hideAdmins`), though its
  admins still give from it (F2). Under the cover a bar says to give by the last day (Dec 8) with the time left.
  While the round is open it offers "Claim your $50–$500" (to `/edit-profile/roles`); someone signed in who has
  claimed sees what they have left of their allowance instead (F14); once the cap is claimed, someone who hasn't sees
  "The round is full", with the waitlist link when there is one. After the end it says "Giving closed on December 8."
- **F31** In place of F4's figures: **claimed** (unrevoked allowances, reviewer bonuses included) of the cap, **given**
  (the fund's donations and pending offers that carry an `actor_id`), **left in pool** (the fund's balance less its
  pending offers, as F4's available to grant) and the number of **participants** (F34). The donate box gives to the
  pool, as on any fund.
- **F32** **Projects**: every project the round gave to (F31's gifts), ranked by dollars, each card topped by "$X from
  N people" (distinct givers).
- **F33** **Gifts**: the 20 newest gifts, "<person> gave $X to <project>" ("offered" for a pending offer),
  tagged "own project" when the giver created the project.
- **F37** **Reviews**: the reviews that earned an unrevoked Reviewer bonus (F40), newest bonus first, drawn as full
  comments like F11's, each tagged with the project or org it reviews and linking to it there. A review since removed,
  held, or on a hidden project drops out.
- **F34** **Participants**: everyone with an unrevoked `roles` allowance, in the order they claimed, with their roles
  from the allowance's `details.roles`, plus Reviewer when they hold a reviewer allowance too.
- **F35** **About** is Austin's launch copy (the deadline in it from `CC_END`), with the role list drawn from `CC_ROLES` and `CC_REVIEWER`. **Pool**
  lists who gave to the fund (F5's Donations).
- **F36** The page loads each kind of data once: the fund's txns and bids, its allowances with their holders, and the
  projects given to; it doesn't query per project or per person.

### Reviewer bonus

- **F40** Reviewer bonus: a Community Choice participant (someone with an unrevoked roles allowance) who posts a review
  of at least `CC_REVIEW_MIN_WORDS` words (250) while the round is open earns `CC_REVIEWER_AMOUNT` ($100) more to give,
  once. A review is a top-level plain comment on a project or an org page; replies, progress updates and other comment
  types don't count, nor does a review of a project the person created (org pages have no owner yet, so any org
  counts). It's checked after the comment is saved and after its author edits it (an edit can bring a review up to
  length); a comment held for review earns it only once an admin approves it. The bonus counts toward the cap, first
  come first served; once the cap is reached it is skipped silently (logged). A failure never stops the comment from
  saving. Before crediting, the review is sent to Pangram (its first 280 words): if Pangram reads half or more of it as
  AI-written or AI-assisted (`CC_REVIEW_MAX_AI_FRACTION`), there's no bonus (logged), and the Reviewer description
  says reviews must be in the person's own words. If Pangram can't score it, there's no bonus either (logged as an
  error); an edit by the author checks it again. The allowance records the comment, its project or org, and the
  Pangram score. Code: `lib/community-choice-review.ts`, called from `lib/comments`.
- **F41** `/admin/community-choice` lists every allowance in the fund, newest first: the person, reason, amount, the
  roles claimed or a link to the review, when it was created and when revoked; and totals: claimed against the cap,
  revoked, and what participants have given and offered as the fund.
- **F42** A site admin can revoke an allowance there, or undo that (`/api/fund-allowances/<id>`). A revoked allowance
  stops counting toward the person's remaining allowance and the cap; money already given stays given. Undoing is
  refused if it would take the round over its cap. A revoked Reviewer bonus isn't earned again by another review.
  Revoking asks for an optional reason (`details.revoke_reason`), which the admin page shows under the revoke time and
  the person sees under the withdrawn line on their claim page; it can be changed later without unrevoking, and
  undoing clears it. Nobody is emailed.

### 2026 Liquid Lottery

A donor lottery where entrants can hand their tickets to someone else (spec: Notion "2026 Liquid Lottery"). A
preview for now: nothing is stored, and the page shows made-up entrants. Math: `utils/liquid-lottery.ts`.

- **F50** `/funds/lottery` is its page, a static route (no fund profile yet). Its copy is excerpts from the
  announcement, nothing written for the page.
- **F51** Interactive figures explain it step by step: a plain donor lottery, delegating, chains, splits, then everyone
  on the page plus you, with a Draw. The small figures use you, Amaryllis, Bentham and Comet (the announcement's Alice
  and Bob become them). Example people go by first name; their pictures keep both initials.
  The delegating figure shows each person's tickets as their own block, yours fixed top left with an orange border.
  Otherwise each shows the tickets as 100 squares, colored by who decides if that square is drawn and grouped that
  way, with yours outlined; beside it, each person with a bar of how they split their tickets and their chance to
  decide. "Visualize all as flows" swaps every figure for circles sized by chance to decide and arrows as thick as
  the share of tickets passing along them.
- **F52** No minimum self share for now. A ticket follows delegations but never returns to someone it already passed
  through: a delegation that would close a loop is ignored and that share stays put, so every chain ends. A
  person's chance to decide is the share of all tickets that stops with them.
- **F53** A delegation can name someone not in the pool (a nominee), who has 24 hours to join. Until then the page
  shows them dashed, as "nominated".
- **F54** The draw picks a dollar of entries at random, then follows it: at each person it stops with their self share,
  else moves to a delegate in proportion to their shares. The match adds to the pool, not to anyone's tickets.
- **F55** **Candidates**: everyone campaigning or holding someone else's tickets, by chance to decide, with their
  campaign and who backs them. **Ballots**: every entrant, largest first, with how they split their tickets and why.

## Decisions

| Date       | Decided by | Decision                                                                                                                                                                                     | Why                                                          |
| ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 2026-11-25 | Caroline   | No Applications section for Sunlight Fund (F5)                                                                                                                                               | It considers any public proposal; no cause to apply to       |
| 2026-11-11 | Caroline   | Build on the existing `fund` profile type, with `fund_admins`, for the new fund                                                                                                              | One page instead of a profile, a project and a cause         |
| 2026-11-11 | Caroline   | Falcon Fund stays as it is for now                                                                                                                                                           | Prove the model on the new fund before moving a live fund    |
| 2026-11-11 | Caroline   | Applications through a cause, as Falcon does (F6)                                                                                                                                            | The create form already handles it                           |
| 2026-11-11 | Caroline   | Either admin gives alone; no approval step (F2)                                                                                                                                              |                                                              |
| 2026-11-11 | Caroline   | Admins withdraw fund offers and hear about donations (F8, F9); regrantor-style grants wait                                                                                                   |                                                              |
| 2026-11-18 | Austin     | Fund links unfurl as a card drawn like the cover (F12)                                                                                                                                       | A fund page is shared to raise money                         |
| 2026-11-18 | Caroline   | Match a grant to its admin's comment by time, no new column (F11)                                                                                                                            | Each Sunlight grant so far has its comment within an hour    |
| 2026-12-01 | Austin     | Community Choice 2026 is a fund with per-person allowances, one deadline, a $100k cap including reviewer bonuses, no matching (F13–F16)                                                      | Money stays in one place; unspent allowances simply expire   |
| 2026-12-02 | Caroline   | Reviewer bonus only for reviews Pangram reads as under half AI-written or AI-assisted; fails closed (F40)                                                                                    | 13 of the first 17 bonuses went to AI-written reviews        |
| 2026-12-01 | Caroline   | Participants can edit their roles while the round is open, and the allowance follows, up or down (F26)                                                                                       |                                                              |
| 2026-12-01 | Austin     | 2024 matching account renamed @community-choice-2024 so the new fund takes `/funds/community-choice`; the 2024 cause page is unchanged                                                       |                                                              |
| 2026-11-16 | Austin     | Funds at `/funds/<username>`, with a `/funds` index; @sunlight-fund renamed to @sunlight; page redesigned along the lines of /orgs (F1, F5, F10)                                             | A home for funds, and a page fit to raise money on           |
| 2026-12-03 | Austin     | Falcon Fund becomes a fund at `/funds/falcon`, Marcus its only admin; the shared falcon@manifund.org login's comments, grants and offers move to Marcus (F16); the login stays for now (F17) | One page for the fund, like Sunlight's                       |
| 2026-12-02 | Austin     | `/funds` in the desktop sidebar, after Orgs; not in the phone's bottom bar, which is full                                                                                                    | Funds are worth finding without a direct link                |
| 2026-12-04 | Austin     | Liquid Lottery preview at `/funds/lottery`: made-up entrants, no 5% baseline (loops stop), CC funds can enter, admin draw first (F50–F55)                                                    | Draw is Dec 16; the page shows the idea before entries exist |

## Open questions

- Regrantor-style grants (a fund creating a project for a grantee, `give_grant_v2`) aren't available as a fund.

## Tests

- **Routes**: F2, F14, F20, F23 (`tests/routes/funds.test.ts`).
