// "Manifund" (or "Trust & Safety") in a username or display name is held for admin review without
// asking the model (people U2; the 2026-11-04 "Manifund_Support" phishing account). Shared so the
// sign-up and profile forms can warn about it before the server holds the account.
export const STAFF_NAME = /manifund|trust\s*(&|and)?\s*safety/i
