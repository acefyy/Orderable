export function isConfirmedDisconnect(
  value: unknown,
  userId: string,
  purgePending = false,
): boolean {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  if (body.ok !== true || !body.session || typeof body.session !== "object") return false;
  const session = body.session as Record<string, unknown>;
  return session.userId === userId && session.status === "disconnected" &&
    (!purgePending || body.pendingPurged === true);
}
