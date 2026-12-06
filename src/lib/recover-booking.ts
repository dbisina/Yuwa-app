export function parseManageLink(value: string, allowedOrigins: string[]) {
  if (value.length > 2048) return null;
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.username || url.password || (url.protocol !== "https:" && url.protocol !== "http:") ||
      !allowedOrigins.some((origin) => origin && new URL(origin).origin === url.origin)) return null;
  const ref = /^\/manage\/(YW-[0-9A-F]{6})\/?$/.exec(url.pathname)?.[1];
  const tokens = url.searchParams.getAll("t");
  if (!ref || tokens.length !== 1 || !/^[A-Za-z0-9_-]{32}$/.test(tokens[0])) return null;
  return { ref, token: tokens[0] };
}

export function upsertRecovered<T extends { ref: string; reminderId: string | null; reminderFor: string | null; prepDone: string[] }>(visits: T[], recovered: T): T[] {
  const existing = visits.find((visit) => visit.ref === recovered.ref);
  if (!existing) return [...visits, recovered];
  const { reminderId, reminderFor, prepDone } = existing;
  return visits.map((visit) => visit.ref === recovered.ref ? { ...recovered, reminderId, reminderFor, prepDone } : visit);
}
