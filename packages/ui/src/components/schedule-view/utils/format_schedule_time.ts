/** Writes a time of the day. The end of the day is `24:00`. */
export function formatScheduleTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  const hText = hours < 10 ? `0${String(hours)}` : String(hours);
  const mText = minutes < 10 ? `0${String(minutes)}` : String(minutes);
  return `${hText}:${mText}`;
}
