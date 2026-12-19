import assert from "node:assert/strict";
import test from "node:test";
import { getAccountDeletionGuardError } from "../lib/account-deletion-guard";

test("account deletion rejects missing passwords even for fresh sessions", () => {
  assert.equal(
    getAccountDeletionGuardError("/delete-user", {}),
    "The current password is required to delete this account.",
  );
  assert.equal(
    getAccountDeletionGuardError("/delete-user", { password: "  " }),
    "The current password is required to delete this account.",
  );
});

test("account deletion permits the password flow for Better Auth to verify", () => {
  assert.equal(getAccountDeletionGuardError("/delete-user", { password: "correct horse" }), null);
});

test("the token callback cannot bypass password confirmation", () => {
  assert.equal(
    getAccountDeletionGuardError("/delete-user/callback", { token: "valid-looking-token" }),
    "Account deletion must be initiated with the current password.",
  );
});

test("the deletion guard leaves unrelated Better Auth routes alone", () => {
  assert.equal(getAccountDeletionGuardError("/change-password", {}), null);
  assert.equal(getAccountDeletionGuardError("/request-password-reset", {}), null);
});
