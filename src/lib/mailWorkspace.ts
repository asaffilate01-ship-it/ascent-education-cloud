type Member = Record<string, unknown>;
export function mayCompose(
  members: Member[],
  user: string | undefined,
  box: string | undefined,
) {
  return (
    !!user &&
    !!box &&
    members.some(
      (m) => m.mailbox_id === box && m.user_id === user && m.can_send === true,
    )
  );
}
export function addresses(value: string) {
  const parts = value.split(",").map((a) => a.trim());
  if (
    /[\r\n]/.test(value) ||
    parts.some((a) => !/^([^\s@,<>]+)@([^\s@,<>]+)\.([^\s@,<>]+)$/.test(a))
  )
    return [];
  const unique = new Map<string, string>();
  for (const address of parts) {
    const key = address.toLowerCase();
    if (!unique.has(key)) unique.set(key, address);
  }
  return [...unique.values()];
}
