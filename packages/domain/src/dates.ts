/** `YYYY-MM-DD` arithmetic on day numbers (no `Date`: the domain has no clock). */

export type Day = string;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isDay = (s: string): boolean => DAY_RE.test(s) && fromDayNumber(toDayNumber(s)) === s;

/** Days since 1970-01-01 (H. Hinnant's days_from_civil). */
export const toDayNumber = (day: Day): number => {
  const m = DAY_RE.exec(day);
  if (!m) throw new Error(`Not a day: ${day}`);
  let y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  y -= mo <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

const pad = (n: number, w: number): string => String(n).padStart(w, '0');

export const fromDayNumber = (n: number): Day => {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
};

export const addDays = (day: Day, days: number): Day => fromDayNumber(toDayNumber(day) + days);
