import { calendarWeekdayLabels } from "../constants/calendar_weekday_labels.js";

export function resolveOrderedWeekdays(
  firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6,
): readonly string[] {
  const labels: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const label = calendarWeekdayLabels[(firstDayOfWeek + i) % 7];
    if (label !== undefined) {
      labels.push(label);
    }
  }
  return labels;
}
