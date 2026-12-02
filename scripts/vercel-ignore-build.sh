#!/bin/sh
# Vercel "Ignored Build Step": exit 0 skips the deploy, exit 1 builds.
# Skip only when everything since the last deployed commit is docs, tests or Markdown.
# Build whenever that can't be checked: no previous deploy, a Redeploy of the same
# commit, or a previous commit missing from the shallow clone (e.g. after a force-push).
prev="$VERCEL_GIT_PREVIOUS_SHA"
[ -n "$prev" ] || exit 1
[ "$prev" != "$VERCEL_GIT_COMMIT_SHA" ] || exit 1
git cat-file -e "$prev^{commit}" 2>/dev/null || exit 1
git diff --quiet "$prev" HEAD -- . ':(exclude)docs' ':(exclude)tests' ':(exclude)*.md' || exit 1
exit 0
