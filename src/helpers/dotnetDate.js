export function toDotNetRoundTrip(date) {
  const pad = (n, w) => String(n).padStart(w, "0");
  const year = pad(date.getUTCFullYear(), 4);
  const month = pad(date.getUTCMonth() + 1, 2);
  const day = pad(date.getUTCDate(), 2);
  const hours = pad(date.getUTCHours(), 2);
  const minutes = pad(date.getUTCMinutes(), 2);
  const seconds = pad(date.getUTCSeconds(), 2);
  const fraction = pad(date.getUTCMilliseconds(), 3) + "0000";
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${fraction}+00:00`;
}

export function parseCsvDateUtc(raw) {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed);
  const date = new Date(hasZone ? trimmed : `${trimmed}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
