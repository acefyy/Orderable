export function getAccountDeletionGuardError(path: string, body: unknown): string | null {
  if (path === "/delete-user/callback") {
    return "Account deletion must be initiated with the current password.";
  }
  if (path !== "/delete-user") return null;

  const password =
    body && typeof body === "object" && "password" in body
      ? (body as { password?: unknown }).password
      : undefined;
  if (typeof password !== "string" || password.trim().length === 0) {
    return "The current password is required to delete this account.";
  }
  return null;
}
