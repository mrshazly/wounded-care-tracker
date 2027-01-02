# Cloud Functions — free alternative audit (no Blaze)

Date: 2027-01-02. `functions/` is undeployed; deploying it needs Blaze. Audit of what the live client actually calls:

- Only callable used by `hosting/index.html`: `completeForcedPasswordChange`.
  - Free path already in place: forced change is driven by the `userAccess.mustChangePassword` profile flag; after `updatePassword`, the client clears the profile flag (rules allow exactly that self-update: `mustChangePassword true→false` + `updatedAt/updatedBy` only) and proceeds. The callable is best-effort only.
  - Residual gap: legacy accounts whose flag exists **only** as an Auth custom claim still need the callable or an admin clearing the claim. No new accounts get claim-only flags (invite flow writes the profile flag). Fix without Blaze: AppCreator clears the claim / resets the account from Firebase console if such an account ever appears.
- `initializeAdmin`, `createStaffAccount`, `listStaffAccounts`, `updateStaffAccount`, `getInvoiceUrl`: not called by the live client. Staff creation runs on invites + client claim, enforced by Firestore rules. No free replacement needed.
- Scheduled backups / PITR / Storage bucket remain Blaze-only and are explicitly out of scope (Mostafa: no paid plan). Weekly private-repo backup cron covers data backup for free.

Conclusion: nothing in the live workflow requires Cloud Functions or Blaze.
