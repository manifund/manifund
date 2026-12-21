# Comments

What people write about something on Manifund: a project, a person or an organization. How it used to work and how it
changed: `history.md`.

## What comments are for

- **The evaluative discussion of a project**: questions, answers, regrantors' reasoning, worries, creators'
  responses. It's where judgment happens in public.
- **Reasoning behind money.** A regrantor's rationale for a grant is a comment the grantee can't edit; after donating
  or voting, people are invited to say why.
- **Accountability.** Progress updates and final reports are comments by the project's creator.
- **Reputation.** Comments on people's profiles (vouches, appraisals) add to the public record.
- **Staying informed.** Followers, mentioned people and the people answered hear about new comments.
- **Signal.** Comments count toward a project's ranking; notable ones go in the weekly digest; agents read them
  through the API and MCP server.

## How it's built

- **One `comments` table** for every target, with **one explicit column per target** (`project`, `profile_id`, `org_id`)
  and a check that exactly one is set. Each row says plainly what it's about; foreign keys cascade. (We chose this
  over a generic `target_type` + `target_id` pair, which loses foreign keys; over link tables per target
  (`project_comments`, …), which can't say "exactly one" without triggers and read as "a comment can be about
  several things"; and over a separate `discussions` table, which adds a hop nobody needs yet.)
- **One writer.** Only server code in `lib/comments` writes comments (post, edit, moderate, report), with one rules
  file per target (`lib/comments/targets/`: who may post what, who gets notified, how it's labelled). The database
  refuses direct writes from browsers.
- **The database guards what must always hold**: one target, one level of replies on the same target, and a copy of
  the old version on every change of a comment's words.
- **Side tables belong to comments only**: `comment_revisions` (past versions), `comment_reports`, `comment_rxns`
  (reactions). Other objects (e.g. project descriptions) will have their own history, shaped their own way.
- **Content** is the editor's JSON document (Tiptap); mentions are nodes holding the person's id.
- **Notifications are data**: a `notifications` table, one row per person per comment, used for the in-app list and
  for email (sent right after the response, with a cron as a backup).
- **One component** (`components/comments/comments-section.tsx`) shows threads and the composer on project and profile
  pages.

## Rules

Ids are stable once merged: tests name them, and a removed rule keeps its id in `history.md`. Rules marked
_(not built yet)_ are decided but not yet in the code.

### Targets

- **C1** A comment is about exactly one thing: a project, a person's or an organization's profile, or an org page
  (a review: `docs/product/orgs/README.md`). Funds' accounts
  and causes (programs, rounds, topics) take no comments for now (C2 was removed: see Decisions).

### Posting

- **C3** Only signed-in people post. Everything goes through `lib/comments`.
- **C4** A comment is what the editor produces, with some text (or a mention or an image), up to 10,000 words (far
  above anything written so far, so it never gets in the way of real comments). A longer one is refused with a
  message saying so, and the attempt is logged for review.
- **C37** A link can't hide where it goes. A link whose address carries userinfo — an `@` before the site name, as
  in `https://manifund.org@share.google/abc` — reads as the decoy before the `@` but goes to the host after it, so
  the comment is refused with a message naming both. Real links never need it. An `@` elsewhere in the address (a
  `mailto:`, a path, a query) is fine.
- **C5** A comment can be a plain comment, or have a type: a progress update (by the project's creator), a final
  report, a grant rationale or an admin note. Only progress updates are posted from the comment box; the others come
  from their own flows (closing a project, giving a grant, an admin's verdict). Only top-level comments have a type.
- **C6** Hidden and draft projects take no comments (a draft's creator can't comment on it before publishing).
- **C7** Commenting on a project follows it.
- **C8** On a profile, the person can reply to comments but not start a thread (their own words go in their About
  section).
- **C9** Rate limits, set so that normal use never meets them: they're there to stop floods. Refusals say which
  limit and when to try again (the text stays in its editor). Server flows (grant rationale, admin note, final
  report) aren't limited.

  | What                     | Limit            | Admins get a warning when someone passes, in a day |
  | ------------------------ | ---------------- | -------------------------------------------------- |
  | Comments on projects     | 30 per 5 minutes | 60                                                 |
  | Comments on profiles     | 10 per 5 minutes | 30                                                 |
  | Reviews of organizations | 10 per 5 minutes | 30                                                 |
  | Reports                  | 10 per 5 minutes | 20                                                 |

  For scale (up to September 2026): the busiest people wrote 7 comments in 5 minutes and 23 in a day; a fund's
  account posting a batch, 22 and 39.

  (Later, agents that watch for unusual behaviour can take over from the warnings.)

- **C10** Nobody loses what they wrote: when a comment, an edit, a report, a progress update or a final report is
  refused or fails, the text stays in its editor (drafts are also kept in the browser).

### Threads

- **C11** One level of replies. Replying to a reply posts under the top-level comment, starting with an @mention of
  the person answered.

### Editing and history

- **C12** Authors can edit their comments at any time. Every version stays public: an "edited" marker opens all of
  them, whole (no diff), newest first.
- **C13** Authors can't delete a comment; they can edit it (e.g. strike through what they retract).
- **C14** Every change to a comment's words keeps the previous version, recording who wrote each version.

### Moderation

- **C15** Moderators (admins) can edit any comment, with a public note; it then shows as "edited by a moderator" and
  the history marks that version with the note.
- **C16** Moderators can remove a comment, with a public reason (meant mostly for private information). It shows as
  "Removed by a moderator: <reason>"; its replies stay, and the thread takes no new replies. The removed text is
  readable only by admins.
- **C17** The author is told (in the app and by email) when a moderator edits or removes their comment.
- **C18** Spam accounts can still be wiped entirely by an admin (their comments deleted).

### Automatic moderation

- **C38** A person's comment (not an admin's, not one posted by another flow) is checked after it's saved, by
  Claude (Sonnet, with Haiku as a fallback), for scam or phishing, impersonation, spam, harassment, doxxing and
  offensive content. Criticism of a project, a grantee or a funder is not harassment. Nobody is notified about the
  comment until the check passes. If the check can't run, the comment stands and notifies as usual.
- **C39** Links are checked first, without the model: a link whose text names one site but goes to another, a raw
  IP address, a look-alike international domain, a misspelling of Manifund, Stripe, PayPal, Coinbase, Mercury or
  Google, or a site Google Safe Browsing lists. Any of these holds the comment as possible scam or phishing.
- **C40** A flagged comment is held: everyone sees a collapsed "Comment hidden pending review: <category>" in its
  place and can click to show it. A revealed comment held as possible phishing shows its links as plain text. A
  comment held for private information can't be shown: its words are kept aside for admins until review. A held
  comment notifies nobody, stays out of the home feed, the digest, the API's text and the counts, and can't be
  edited by its author until reviewed. Replies are allowed.
- **C41** A held comment goes to the review queue with a report from the AI moderator (its categories and reason)
  and an alert to the team's Discord. Admins approve it (the hold lifts, and the notifications that waited go out),
  or remove it with a public reason (C16: the placeholder becomes "Removed by a moderator", and nothing can be
  shown).
- **C42** An author's edit is checked again the same way; an edit can't lift a hold.

### Reports

- **C19** Anyone signed in can report someone else's comment, once, with an optional note and a "this is spam"
  toggle. Reporters see only their own reports.
- **C20** Admins see open reports per comment (the comment, its author, a link, the notes, and the AI moderator's
  report for a held comment). They dismiss them (the comment stays; the reports are marked dismissed, kept for
  later; on a held comment this approves it, C41), or remove the comment with a public reason, which closes the
  reports too.

### Reactions

- **C35** People react to comments with emoji, once per emoji (reacting again takes it back). Three reactions are
  tips (🧡 $1, 🏅 $10, 🏆 $100 of charity money, to the commenter). A tip moves the money exactly once, together
  with its reaction: a repeated request (a double click, a direct API call) doesn't charge again. A tip can't be
  taken back. You can't tip your own comment (it isn't offered, and the server refuses it).

### Karma and quality

The problem these rules answer: many comments are low quality (AI-written, or not very helpful), and they reach
people through the comments feed, follows and replies (spec: "Manifund Comments Spec" in Notion, December 2026).

- **C45** Every comment has karma, shown between ▲ and ▼ under it. It starts at its author's own upvote
  (log10 of the author's karma, `karmaWeight`), plus Claude's vote (C46), people's votes (C47) and positive reactions
  (weighted as in the author's karma, `/about/karma`). Everything but the author's own upvote adds to the author's
  karma. A vote moves the comment and its author at once; the hourly karma recompute rewrites both
  (`utils/karma.ts`, `db/karma.ts`).
- **C46** Claude casts the first vote on a person's comment (not an admin's, not one posted by another flow), in
  the same check as C38: up if it is particularly helpful or insightful, down if it is incoherent or poorly written
  without adding useful information or a request for help, money or attention that has nothing to do with the
  project or the thread, otherwise none (most comments). Besides the comment, its author and where it was posted, Claude sees
  the project's creator and, for a reply, the comment it answers. Its vote is worth 1, like a voter with karma
  10 (`aiCommentVoteWeight`), and shows in the list of votes with Claude's one-line reason. An author's edit is
  voted on again. The prompt and its examples: `lib/comments/ai-vote-prompt.ts`. If the model can't be reached the
  comment simply has no Claude vote.
- **C47** Anyone signed in can vote a comment up or down, once (voting the same way again takes it back), weighted
  by their karma as for projects. Not your own comment, a removed one, or one held for review. Votes are public:
  the arrows say so, and clicking the comment's karma lists who voted which way.
- **C48** A comment is collapsed when its karma is below zero, or when it has 100 words or more, Pangram finds it
  likely AI-written (fraction AI ≥ 0.5, the same threshold as projects; Pangram runs in the same check as C38 and
  again after an author's edit) and its karma isn't above zero: an upvote from Claude or a person, or an author
  with karma above 1 (their own upvote, C45), keeps it visible. A collapsed comment shows as "Comment hidden: <why>" in its thread and anyone can
  open it; it stays out of the home feed (C31) and the weekly digest (C36), doesn't count toward its project's karma,
  and notifies nobody if it is collapsed when the check finishes. Replies are allowed.

### Notifications

- **C21** Each new comment notifies each person at most once, for the strongest reason: a reply to you, a mention of
  you, a comment on your project or profile, a progress update or final report on a project you follow, a comment on
  a project you follow. Nobody is notified of their own comment.
- **C22** Who hears about what:
  - project: its creator; followers (top-level comments); the person replied to; mentioned people;
  - profile: the person; the person replied to; mentioned people;
  - org page: the person replied to; mentioned people (the page has no owner yet).
- **C49** New accounts can't use comments to ping people who didn't ask to hear from them. Below 20 karma a
  mention notifies nobody who wouldn't hear about the comment anyway (as the owner, the person replied to, or a
  follower). And an author can notify only so many distinct people a day directly (as the owner, the person replied
  to or someone mentioned): 1 below 20 karma, 3 below 50, no limit from 50. "A day" is the last 24 hours; someone
  already notified in it uses no new slot; the person replied to comes first, then mentions, then the owner.
  Followers (of the project or the author) opted in and are never limited. The comment always posts, its mentions
  still link, and the author is told who won't be notified. Admins and server flows (grant rationale, admin note,
  final report) aren't limited (`lib/comments/notify-limits.ts`).
- **C23** No double emails for one event. When a regrantor gives a grant, the recipient already gets a "you received
  a grant" email, and when an admin approves or rejects a proposal, its creator gets a verdict email. The rationale
  and the admin's note posted with them are comments too, so they would also trigger a "new comment on your project"
  email; instead, the creator gets only the in-app notification for them.
- **C24** Emails go out right after the comment is saved, or in the daily summary, depending on each person's email
  choice (`../notifications/README.md` N4, N5); failures are retried, and a check every 10 minutes sends
  what was missed and raises an alert when something has waited over 30 minutes. If notifications fail, the comment
  still stands (and the failure is logged).
- **C25** `/notifications` lists a person's notifications, newest first, and marks them read; the sidebar's bell
  carries a badge with how many are new ("9+" above nine), which clears once the person has opened the page, without
  a page reload.

### Comments posted by other flows

- **C26** Giving a grant: the money and the project are saved together; the rationale is then posted as a "grant
  rationale" comment. If that fails, the grant stands and the regrantor is asked to post the rationale again.
- **C27** An admin's verdict on a proposal, with a note: the note becomes an "admin note" comment.
- **C28** Closing a project: the final report is saved before the project completes, so a report that fails leaves
  the project open. Only its creator can close it.

### Display and data

- **C29** Project comments keep the creator badge and "gave $X" tags (a fund admin's comment on the fund's grant
  says what the fund gave instead: F11 in `docs/product/funds/README.md`); after donating or voting, the comment box
  invites people to say why.
- **C30** A profile's Comments section lists the comments the person wrote on projects and orgs, newest first, 25 at a
  time with "Show more" (U7). Comments on profiles, and on hidden projects, aren't listed.
- **C31** The home feed includes comments on every target, tagged with where they were posted (and, for a reply,
  whom it answers); comments on hidden projects, removed comments, held comments (C40) and collapsed comments (C48)
  stay out. Filters show only updates (progress
  updates and final reports), grant reasoning, or discussion (plain comments). The weekly digest covers project
  comments. _(Planned: search, and filters by where and tag.)_
- **C32** Mentions show the person's current username and link to their profile even after a rename.
- **C33** The public API returns each comment's target (`project`, `profile_id` or `org_id`), type, and edit and
  removal fields; a removed comment has no content.
- **C34** Posting, editing, moderation, reports, refusals for limits and notifications write structured log lines.
- **C36** The weekly digest highlights the week's notable project comments: each positive reaction from someone
  else adds log10 of the reactor's karma (tips multiply, as in karma), plus half of log10 of the author's karma. A
  comment needs a score of 1 (an author with karma 100, or one reaction from someone with karma 10) and either a
  positive reaction or 100 characters; replies and admin verdict notes never count. The best one on each highlighted
  project goes with it (P23), then up to 5 more, one per project, highest first; a quiet week can have none. Creators' updates count like any comment. Constants in `utils/notable-comments.ts`.
- **C43** During Community Choice, a review of 250+ words posted as a top-level plain comment on a project (not your
  own) or an org page earns its author the Reviewer bonus, once (`../funds/README.md` F40). Posting and editing never
  wait on it or fail because of it.
- **C44** A comment not written in English is machine-translated into English after it's saved, and readers see
  the English version with "Show original (<language>)" under it, which swaps the original back in place ("Show
  English translation" swaps back). The author sees their own words by default. Formatting, links and mentions carry over; code
  isn't translated. An edit, removal or doxxing hold drops the old translation and the new words are translated again;
  a failed translation just leaves the original. Gemini 3.8 Flash through OpenRouter, Claude Haiku as the fallback
  (`lib/comments/translate.ts`); clearly English text skips the model. Emails, the digest and the API show the
  original.

## Decisions

Newest first. Everything here is also reflected in the rules above.

| Date       | Decided by        | Decision                                                                                                                                                                                                                                                                                                                                                                                          | Why                                                                                                                                                                                                                                                                                                      |
| ---------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | Carol             | Below 20 karma mentions only notify people who'd hear anyway; direct notifications capped at 1 person a day below 20 karma, 3 below 50 (C49)                                                                                                                                                                                                                                                      | A two-day-old account posted comments on its own proposals that tagged funders who hadn't taken part, pitching to them. People downvoted them, but the funders had already been emailed. Claude's vote didn't catch it: the comments were on topic                                                       |
| 2026-12-18 | Carol             | Claude's vote also downvotes requests for help, money or attention that have nothing to do with the project or the thread (not off-topic comments in general: jokes get no vote), and sees the project's creator and, for a reply, the comment it answers (C46)                                                                                                                                   | It gave no vote to "Hey help me @smcaleese", a reply on Lightcone, and downvoted the same person's "Pls help 😫" 13 minutes later: without the thread it couldn't tell the reply had nothing to do with it                                                                                               |
| 2026-12-17 | Carol             | A likely AI-written comment collapses only while its karma isn't above zero (C48)                                                                                                                                                                                                                                                                                                                 | In the first week's backfill Pangram hid 5 comments Claude upvoted, among them the spec's own first upvote example (Pangram 1.00) and a creator's progress update: written with AI help, still worth reading. Upvotes now outrank Pangram; AI-written comments nobody vouches for still collapse         |
| 2026-12-16 | Carol             | Comments get karma, with public up/down votes weighted by karma; the author's own upvote to start; Claude's first vote worth 1; collapse below zero and when Pangram finds 100+ words likely AI-written (C45-C48). Claude's vote counts toward the author's karma too (an exception to P9's "karma stays human-only"). Claude's vote and Pangram were backfilled on the last week's comments only | Low-quality and AI-written comments reach people through the feed, follows and replies. A vote worth 1 is enough to hide a new account's bad comment and one human vote can overturn it; one self-upvote keeps the author's head start small. The week's backfill is to see it working without waiting   |
| 2026-12-08 | Austin            | Machine-translate comments not written in English, shown by default with a "Show original (X)" toggle (C44); Gemini rather than Claude Haiku                                                                                                                                                                                                                                                      | Gemini models led the human evaluations of WMT25 and WMT26; Artificial Analysis has no translation benchmark. OpenRouter already carries every model call, so no new keys                                                                                                                                |
| 2026-11-05 | Carol             | Claude checks people's comments after posting; a flagged comment is collapsed for everyone with its category and can be revealed (except private information), and waits in the review queue; links are checked without the model first, including Google Safe Browsing; enforced from the start (C38-C42)                                                                                        | The 2026-11-04 phishing attack ran for 33 minutes across 82 threads with nothing reading the comments; showing that something was hidden, and why, keeps moderation visible (C16's transparency) while a reviewer catches up. Posting stays instant: the check runs after, and notifications wait for it |
| 2026-11-04 | Austin            | Refuse a link whose address carries userinfo, an `@` before the site name (C37)                                                                                                                                                                                                                                                                                                                   | A "Manifund_Support" account spammed 82 threads with `https://manifund.org@share.google/...`, which reads as Manifund and goes elsewhere; the pattern is exact and has no legitimate use in a comment (`docs/postmortems/2026-11-04-manifund-support-phishing.md`)                                       |
| 2026-10-12 | Vals              | The unread count becomes a badge on the sidebar's bell instead of "Notifications (n)"; it clears once `/notifications` is opened, not only after a reload (bug report from the team, 2026-10-09) (C25)                                                                                                                                                                                            | Easier to spot, and the label stays steady. The sidebar sits in the root layout, which survives client-side navigation, so it kept showing the count from before the visit                                                                                                                               |
| 2026-10-07 | Austin            | Org pages take comments, as reviews: a third target column, `org_id`                                                                                                                                                                                                                                                                                                                              | Reviews need everything comments already have (editing, moderation, reports)                                                                                                                                                                                                                             |
| 2026-10-05 | Vals              | Programs (causes, e.g. Falcon Fund) take no comments for now; C2 removed. Two target columns stay (`project`, `profile_id`), over one generic parent column or link tables                                                                                                                                                                                                                        | Causes are keyed by slug, not id, and will be reworked; two columns keep real foreign keys and a one-line "exactly one" check                                                                                                                                                                            |
| 2026-09-30 | Vals              | Word limit of 10,000 words for every comment (C4)                                                                                                                                                                                                                                                                                                                                                 | Never triggers normally: the longest comments so far are ~3,800 words (a progress update) and ~2,200 (thoughtful funding reasoning)                                                                                                                                                                      |
| 2026-09-30 | Vals              | Rate limits never meet normal use (C9); the numbers are Claude's proposal from real use                                                                                                                                                                                                                                                                                                           | Stop floods only                                                                                                                                                                                                                                                                                         |
| 2026-09-30 | Vals              | Rate limits per 5 minutes, with a daily threshold that warns admins (C9); refusals explain themselves and never lose the text (C9, C10)                                                                                                                                                                                                                                                           | Stop floods without blocking normal use; watch for odd behaviour                                                                                                                                                                                                                                         |
| 2026-09-30 | Vals              | A word limit, with refused attempts logged for review (C4)                                                                                                                                                                                                                                                                                                                                        | Very long comments are rare and worth a look                                                                                                                                                                                                                                                             |
| 2026-09-30 | Vals              | Removing a reported comment always closes its reports; no "keep open" option (replaces the toggle decided earlier the same day)                                                                                                                                                                                                                                                                   | Simpler; the follow-up case hasn't come up                                                                                                                                                                                                                                                               |
| 2026-09-30 | Vals              | Acting on a reported comment has an "also close the reports" toggle (C20); replaced the same day, see above                                                                                                                                                                                                                                                                                       | Sometimes a report needs a follow-up after acting                                                                                                                                                                                                                                                        |
| 2026-09-30 | Vals              | Profile comments stay plain for now: no separate vouch type                                                                                                                                                                                                                                                                                                                                       | Simple by default; revisit once people use them                                                                                                                                                                                                                                                          |
| 2026-09-30 | Vals              | Tags people choose (recommendation, question, concern, evaluation), for search and filters: planned                                                                                                                                                                                                                                                                                               | Let readers find the kind of comment they want                                                                                                                                                                                                                                                           |
| 2026-09-30 | Vals              | Evaluations of projects shelved: comments only for now                                                                                                                                                                                                                                                                                                                                            | Scope                                                                                                                                                                                                                                                                                                    |
| 2026-09-30 | Team              | Only programs take cause comments, not topic causes (C2; superseded 2026-10-05: no cause comments for now)                                                                                                                                                                                                                                                                                        | Topics are categories; programs have people and decisions to discuss                                                                                                                                                                                                                                     |
| 2026-09-30 | Team              | No deletion by authors; moderators edit with a note or remove with a reason (C13, C15-C17)                                                                                                                                                                                                                                                                                                        | Transparency: what was said stays on record; removal is for private information                                                                                                                                                                                                                          |
| 2026-10-01 | Vals              | Past grant rationales get their label at deploy; the comments feed's pager counts what it shows, up to 7 pages as before (C31)                                                                                                                                                                                                                                                                    | The "Grant reasoning" filter should find the history too                                                                                                                                                                                                                                                 |
| 2026-09-30 | Vals              | No tipping your own comment (C35)                                                                                                                                                                                                                                                                                                                                                                 | Sending yourself money is confusing; none in production so far                                                                                                                                                                                                                                           |
| 2026-09-30 | Vals              | No commenting guidelines on profiles for now (C8)                                                                                                                                                                                                                                                                                                                                                 | Don't solve a problem before it appears; fewer words                                                                                                                                                                                                                                                     |
| 2026-09-28 | Vals              | Reports: optional note and a spam toggle, no reason list (C19)                                                                                                                                                                                                                                                                                                                                    | Simple by default                                                                                                                                                                                                                                                                                        |
| 2026-09-28 | Vals              | Profile owner replies but doesn't start threads; profile comments in the home feed; owner notified (C8, C22, C31)                                                                                                                                                                                                                                                                                 | Their own words go in their profile; comments about them are public discussion                                                                                                                                                                                                                           |
| 2026-09-28 | Vals              | Agents may not comment on people                                                                                                                                                                                                                                                                                                                                                                  | Comments about people need a person behind them (not built yet: see below)                                                                                                                                                                                                                               |
| 2026-09-28 | Vals              | Notifications as a table; sent after the response with a cron backup; a failure doesn't fail the comment (C21-C25)                                                                                                                                                                                                                                                                                | One path for every comment; in-app list and email settings on the same rows                                                                                                                                                                                                                              |
| 2026-09-28 | Vals              | Server-only writes through `lib/comments`; grant functions stop inserting comments (C3, C26-C28)                                                                                                                                                                                                                                                                                                  | One place for the rules; money stays atomic, comments don't need to be                                                                                                                                                                                                                                   |
| 2026-09-28 | Vals              | Mentions by user id (C32)                                                                                                                                                                                                                                                                                                                                                                         | Renamed users' mentions broke                                                                                                                                                                                                                                                                            |
| 2026-09-28 | Vals              | One level of threads (C11)                                                                                                                                                                                                                                                                                                                                                                        | Enough in practice; simpler to read                                                                                                                                                                                                                                                                      |
| 2026-09-28 | Vals              | Edit history as whole past versions, no diff (C12)                                                                                                                                                                                                                                                                                                                                                | Simple by default                                                                                                                                                                                                                                                                                        |
| 2026-09-28 | Vals              | Comments have their own history, not a shared "text with history" unit                                                                                                                                                                                                                                                                                                                            | Less interconnection; project descriptions will want a different, structured history                                                                                                                                                                                                                     |
| 2026-09-28 | Vals              | Avoid type-specific data on comments (evaluation scores, if they come, get their own table)                                                                                                                                                                                                                                                                                                       | Most comments share one structure                                                                                                                                                                                                                                                                        |
| 2026-09-28 | Vals              | One comments table with one column per target                                                                                                                                                                                                                                                                                                                                                     | Clear what each row is about; real foreign keys; simple to query                                                                                                                                                                                                                                         |
| 2026-09-28 | Vals, with Austin | Comments everywhere (profiles, programs), starting with profiles                                                                                                                                                                                                                                                                                                                                  | Reputation is built from what others say about people and programs                                                                                                                                                                                                                                       |

## Open questions

- **Numbers proposed by Claude, not yet reviewed by the team**: the rate limits (C9) and the order of notification
  reasons (C21).
- **What commenting on a profile is for (C8)**: vouches only, or also concerns? Calling the section "vouches" would
  make it clearer, but would rule out negative information (Vals, 2026-09-30).

## Later

- **Tags** people choose (see Decisions); a search and filter bar on the feed (C31).
- **Agents** can't comment on people: needs profiles to say who is an agent.
- **Notification settings**: a settings page where each person turns emails on or off, and moving Manifund's other
  emails (about 24 kinds) onto notifications so they also show in the app. Until then some things only email, which
  is fine.
- **Comments on programs** (funds, rounds), once causes are reworked (they have no id today, only a slug).
- **Following** people and programs, and more thought on what following a project should mean (C7).
- **Vouches** as their own kind of profile comment, if plain comments turn out not to be enough (see Decisions).
- **Evaluations** of projects (shelved), with their own table.
- **The home feed**, reworked once comments on people show up in it at volume.
- **Errors in PostHog**: today only thrown errors reach PostHog; the failures the comment code handles itself are
  only log lines. Worth a ping: notifications that couldn't be recorded (nobody hears about the comment), emails
  that fail or stop going out (with bounced addresses counted as skipped), database failures on posting, editing,
  removing or reporting, a grant's rationale or an admin's note that wasn't saved, a failed verdict, attempts over
  the word limit, and a failed follow after commenting. Also: check that a removal cancelled the comment's pending
  emails, refuse a second final report if closing a project fails halfway, and answer database outages with a 500
  rather than the database's own message.

## Tests

Run locally (not in CI yet): see `tests/README.md`. Each test names the rules it checks.

- **Logic**: C45-C48 (comment karma, `tests/unit/comment-karma.test.ts`), C4 (content checks), C44 (translation format), C21 (one notification per person, strongest reason), C49 (new accounts' notification limits, `tests/unit/notify-limits.test.ts`), links and labels (C32),
  the link check (C39), stripping links from a revealed comment (C40).
- **Database**: C1, C11 (threading), C14 (versions kept, with who wrote them), C16 (removed text hidden), C19 and
  C25 (people see only their own reports and notifications), C24 (two senders never email the same notification),
  C3 (no direct writes from browsers, with the production-only rules applied), C40 (words kept aside for a
  private-information hold aren't readable).
- **Routes**: C2, C3, C5, C6, C8, C9, C12, C13, C15-C17, C19, C20, C26-C28, C38-C42 (with a phishing link, so no
  model call), and the pages and API shape (C30, C31,
  C33).
- **Browser**: posting and replying, editing and the history, a moderator removal, a profile comment, notifications,
  and that a refused comment keeps its text (C10).
- **Unchanged behaviour**: creator badges and "gave $X" tags, reactions and tips, progress updates (their
  reminders and follow-up are now `../projects/` P24-P34), grants with rationales, admin verdicts, the donation "Reply", follows, account wipes, the regranting data
  page, ranking and digest counts, API pagination.
