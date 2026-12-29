# Projects (grant requests)

Stub. To be written the way `../comments/README.md` is: what projects are for, how they're built, numbered rules
(`P1`…), decisions, open questions, tests.

Until then: the overview is in `../intent.md` ("Grant requests", "Giving", "Regranting", "Evaluation and quality");
the lifecycle rules live in `utils/activate-project.ts`, `app/api/close-grants/route.ts` and the SQL functions
`activate_proposal`, `reject_proposal`. Before a proposal activates, each pending offer is checked against its
offerer's current balance (offers they no longer cover are declined), and `activate_proposal` accepts exactly the
offers that were checked.

## AI evaluation

Claude reads each project as a donor would see it and records a 1-5 merit score, a 2-4 sentence opinion, and the
probability it reaches its minimum funding (`project_ai_evals`). The score feeds the homepage's top sort and the weekly
digest; highly rated projects show it on their pages. The prompt was chosen by testing on closed proposals
(`tools/proposal-eval`).

- **P1** Projects posted on or after 1 July 2026 are evaluated; earlier ones aren't, since the model may have seen
  them, outcomes included, in training.
- **P2** The model sees the title, blurb, description, minimum, goal, posting date and creator's name; never votes,
  comments or money raised.
- **P3** A project is evaluated when it's created, published or edited, with a nightly run catching any missed.
  After its first evaluation, edits are evaluated again only while it can still take money (proposal or active).
- **P4** Evaluations are never overwritten: each new text gets its own row, with the stage it was in, so the
  evaluation made when a proposal was posted survives later edits.
- **P5** Evaluations are public, like the rest of a project's data.
- **P6** When the model declines to evaluate a project (some biosecurity proposals), that is recorded and not
  retried for the same text.
- **P8** The first time a project is evaluated 4 or 5, it is posted to the team's Discord alerts channel with its score, chance
  of reaching its minimum, and Claude's opinion. Later evaluations of the same project don't post again.
- **P9** The homepage top sort adds a head start to a project's karma from its AI score (1: -1, 2: +1, 3: +3,
  4: +10, 5: +15; `aiScoreBoost` in `utils/karma.ts`) before the age decay, so new projects start from Claude's
  judgment and community karma takes over as it builds. Karma itself stays human-only, except Claude's first vote on
  comments (`../comments/README.md` C46). The score used is the latest
  evaluation.
- **P10** The weekly digest's last section, _new and closing soon_, lists projects one line each. First, proposals whose
  AI score is 4 or 5 and that are below their minimum, shown twice, in the week they first qualify and the week
  before they close. Then projects posted in the last 7 days, except AI-written ones the homepage hides, rated 3 or
  more by the AI and whose karma plus the AI head start (P9) is above 3, highest first, up to 5. Projects already
  highlighted (P23) are left out. Rules in `utils/digest-projects.ts`.
- **P11** A project whose AI score is 4 or 5 shows a trophy on its card and next to its title ("highly rated by our
  experimental AI rating system"), and an _AI review_ section after Comments, Offers, Shareholders and Donations with the score and Claude's
  opinion; its pill in the section bar says the score ("4/5"). Lower-rated projects show neither. The evaluation shown is the latest, as in P9.
- **P23** The weekly digest opens with the week's totals (money given, donors, projects funded, new proposals,
  comments; new proposals exclude AI-written ones), then up to 4 _highlights_: the projects with the most going on
  that week. A project scores log2(1 + money given or offered to it that week / $250), +0.25 for each donor after the
  first and +1 for each regrantor, plus its notable comments' scores (C36), the best in full and each next at half the
  last; it needs 4 to be highlighted. Each highlight shows the project, that week's grants to it and its best
  comment. Below: other grants of $1,000 or more (or from regrantors), up to 10; other notable comments, one per
  project, up to 5; then P10. Comments under 40 characters count toward a score but aren't quoted. Constants in
  `utils/digest-highlights.ts`.

## Autograntor

An experimental second rater, modeled on Scott Alexander's autograntor. It estimates the expected utility of funding a
proposal in milestone points, where a Plan A US–China pause = 1,000,000 (`tools/autograntor/milestones.md`). Two
independent Claude estimators each build a ledger of consequences. They debate when they diverge, and a final ledger
is simulated for the mean, median, p10 and p90. An admin runs it by hand from Claude Code (`/autograntor <slug>`,
`tools/autograntor/README.md`).

- **P18** For now an admin picks which proposals to run. Once it's automated, it will run on proposals whose latest
  AI evaluation (P9) scores 3 or more, to keep costs down.
- **P19** Each run scores the minimum, the goal, and $10,000 when it lies strictly between them (`grantAmounts`).
- **P20** Edits don't trigger a new run, and a later run adds a row rather than replacing one. Each row keeps the prompt and milestone versions and the ledger it was simulated from.
- **P21** Results are public, like the AI evaluation (P5), at `/projects/<slug>/autograntor`, which 404s for hidden
  and draft projects except for their owner and admins. The project page doesn't link to it yet.

## Stage

- **P7** Only the server moves a project into a stage that follows a decision or a funding outcome: active, not
  funded, or back to proposal. People publish their draft as a proposal, close their active project (complete) and
  hide their project until Manifund approves it; an approved project stays public as the record of what was funded
  (admins can still hide one). Its owner still sees Hide in the ⋯ menu, greyed out, with the reason on hover. A project they create starts as a draft or a proposal. A certificate program without a
  proposal phase starts its projects active only while it's open, as stored in the database. Regrants always create a
  grant proposal. Enforced by the trigger `protect_project_stage` (and `app/api/hide-project/route.ts` for the hide rule); test:
  `tests/db/project-stage.test.ts`.

- **P36** Before approving a grant, an admin is warned (on `/admin/approvals` and the project's admin banner) when
  the creator's location (`projects.location_description`, asked when publishing and not shown publicly) or the
  agreement's recipient country names a sanctioned country: Belarus, Cuba, Iran, North Korea, Myanmar, Russia, Sudan,
  Syria, Venezuela or Yemen, or Crimea, Donetsk or Luhansk. Elsewhere in Ukraine they're asked to check the region.
  Both fields are free text, so it matches names and a few cities and only warns; it never blocks approval
  (`utils/sanctions.ts`).

## Regrants and votes

- **P12** Only regrantors give grants, for more than $0. A grant creates one project and touches nothing else: its
  offer and, for a grant to an email address, its pending transfer belong to that project. Held accounts can't give
  or receive one. Checked in `app/api/create-grant/route.ts` and again in the SQL functions `give_grant_v2` and
  `create_transfer_grant_v2`, which the REST API can call directly; test: `tests/db/grant-rpcs.test.ts`.
- **P13** Each person has at most one vote per project, worth -1, 0 or 1, and casts it only as themselves. Enforced by
  a unique constraint, a check and the insert policy on `project_votes`; test: `tests/db/grant-rpcs.test.ts`.

## Project page

- **P14** A project's page has one column on narrow screens (header, funding card, description, tabs). From the
  `xl` breakpoint, the funding card and an outline sit in a sticky rail on the right: the description's headings
  (when there are at least two), then the sections below (P17) with the same pills as the section bar.
- **P15** The header shows the vote arrows around the project's karma (no net vote count). A vote briefly shows the
  karma it moved, the viewer's vote weight (`karmaWeight`), and the arrows' tooltips say what a vote is worth.
- **P16** Everyone can share; signed-in visitors can follow. The owner sees one Edit button (Edit & publish for a
  draft) and the rarer actions in a ⋯ menu. Admins get the same actions, all in the menu, and a banner when a proposal
  is waiting for their verdict.
- **P17** Comments, offers, shareholders, donations, the AI review and similar projects are all sections of one long
  page under a sticky section bar, as on org pages. Old tab links (`?tab=<id>`), which emails, the digest and
  notifications use (`?tab=comments#<comment id>`, `?tab=bids`, `?tab=shareholders#tabs`), scroll to that section; a
  comment's own `#<id>` scrolls to the comment.
- **P35** Signed-out visitors see a project's page and the homepage feed as they were up to a minute ago; signed-in
  people see them live, so what they just did shows at once. Crawlers are signed-out visitors: twice (28 Nov and
  1 Dec 2026) a burst of them reading uncached pages took the database down. Cause counts may be five minutes old,
  for everyone. Parallel AI's crawler (ShapBot) is welcome but asked to wait 2 seconds between pages (`robots.txt`).

- **P37** What a project has raised, once it's past proposal, counts the USD paid to its owner plus donations to it
  that went to someone else: an earlier owner, when an admin moved the project to a new one. So a transfer doesn't
  reset the total, and the money stays with whoever received it. Share trades between other investors and the
  owner's own payouts tagged with the project don't count. Org pages' "gave $X" beside donors use the same rule.
  Karma (`utils/karma.ts`) still credits only payments to the current owner.

## Progress updates and accountability

Grantees owe us progress updates (grant agreement clause 4.2), and are invited to post more often. Until December 2026 almost none posted, nothing
happened when they didn't, and nobody at Manifund read the ones that did. Now updates have a deadline, missed ones
are followed up by a person, and a project that still won't report is marked publicly and stops receiving or
paying out money. Schedule maths in `utils/update-schedule.ts`; the rest in `lib/update-accountability.ts`,
`app/api/request-updates/route.ts` (daily cron) and `app/api/update-accountability/route.ts` (admin actions).

- **P24** A project owes a progress update at least every 3 months if it signed the individual agreement v4 or the
  org agreement v2 or later, and every 6 months under earlier versions (`projects.update_interval_months`, set at
  signing). Signed agreements keep the clause they were signed with (P22).
- **P25** Deadlines roll: the next update is due one interval after the latest progress update, or after the
  admin's approval (`grant_agreements.approved_at`) if there's none yet, or after creation for old projects with no
  recorded approval. Final reports don't count: they close the project.
- **P26** The creator is emailed on the due date, a week later and two weeks later, each once per deadline
  (`update_reminders`). Only active projects, and only deadlines from 1 December 2026: projects already overdue
  before then get no automatic reminders. Projects that raised nothing through Manifund (P37) get no reminders,
  monthly ones (P34) included.
- **P27** After the third reminder, a project whose updates are required appears at `/admin/overdue-updates`;
  projects already overdue before 1 December 2026 appear there straight away. So do approved projects that were hidden
  without a final report (they still owe updates, but can't post until unhidden, so they can't be marked overdue). An admin emails the creator (and
  signatory) and records the follow-up; if they still don't post, the admin marks the report overdue. Nothing is
  marked automatically. Projects that raised nothing through Manifund (P37) aren't listed, unless already marked:
  there's no money to report on. The page shows what the agreement says the recipient is, so admins can spot 501(c)(3)s
  (P28).
- **P28** Updates are optional for a 501(c)(3), or a project fiscally sponsored by one: an admin ticks this when
  approving the grant (pre-ticked when the agreement says `us_501c3`) or from the follow-up page
  (`projects.updates_optional`). Such projects get the three reminders and nothing more.
- **P29** If someone other than the creator signed the agreement (`grant_agreement_private.signatory_email`), they
  get the same reminder and overdue emails.
- **P30** A project marked _report overdue_ (`projects.report_overdue_at`) shows a red "Report overdue" pill on its
  page (in place of its stage pill) and card. The admin who marks it writes a note, posted on the project, saying why. While any of a person's projects is marked: that project takes no
  donations or offers (admins' manual transfers still work), and the person can't withdraw (Stripe or bank) or
  create or publish projects. Only the server sets or clears these columns (trigger
  `protect_project_update_columns`).
- **P31** Posting a progress update or final report clears the overdue mark and the follow-up at once.
- **P32** Every progress update and final report goes to `/admin/updates` until an admin has read it: reacting to
  it or replying to it marks it read (`comments.admin_seen_at`), as does "Mark read" on that page.
- **P33** The update form shows who will read the update, by name and face: the project's followers, who are
  notified (highest karma first), and the Manifund admins. The reminder emails (P26, P34) name them too. Both link to
  `/projects/<slug>/followers`, the full list of followers (public, like all follows: F2).
- **P34** Projects on the 3-month schedule also get one optional reminder a month in between required updates
  (one and two months after their latest update or approval), 501(c)(3)s included. Creator only, one email each
  (`update_reminders.step = -1`), never followed up. Projects on the 6-month schedule don't get them.
- **P38** Clause 4.2 is easy to miss, so signing also asks the creator to tick a box committing to a public update
  at least every 3 months (`UPDATES_COMMITMENT_TEXT`, saved as `grant_agreements.updates_committed_at`). It's
  required to sign, and the creator ticks it before sending the agreement to an outside signatory too, since they're
  the one who posts.
  Once signed, the project page shows it under the description as the box they checked, with their name, the
  date and a link to the agreement. Only
  agreements from 21 December 2026 have it; it shows even if updates are later made optional (P28).

## Record of what was agreed

- **P22** A signed grant agreement keeps what was signed: the agreement page shows the recipient's name, the project
  title and description as saved at signing (`grant_agreements`), not the current profile or project, so renaming or
  editing later doesn't change it. An approved project with a signed agreement links to it from its byline ("Grant agreement", and "Project as signed" to the saved title and description).
  Deleting the countersigning admin's profile keeps the agreement (`approved_by` is set to null).
