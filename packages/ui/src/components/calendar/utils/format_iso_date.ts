export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  const monthText = monthIndex + 1 < 10 ? `0${String(monthIndex + 1)}` : String(monthIndex + 1);
  const dayText = day < 10 ? `0${String(day)}` : String(day);
  return `${String(year).padStart(4, "0")}-${monthText}-${dayText}`;
}
