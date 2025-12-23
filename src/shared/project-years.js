const FIRST_YEAR = 2026;

/** "2026" in the first year, then "2026–2027" and so on. */
export function projectYears(now = new Date()) {
  const year = now.getFullYear();
  return year > FIRST_YEAR ? `${FIRST_YEAR}–${year}` : String(FIRST_YEAR);
}
