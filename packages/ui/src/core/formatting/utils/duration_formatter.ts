export class DurationFormatter {
  static formatAccessibleDuration(totalSeconds: number): string {
    const safeSeconds = Math.max(0, Math.round(totalSeconds));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const seconds = safeSeconds % 60;

    const parts: string[] = [];
    if (hours > 0) {
      parts.push(`${String(hours)} ${hours === 1 ? "hour" : "hours"}`);
    }
    if (minutes > 0) {
      parts.push(`${String(minutes)} ${minutes === 1 ? "minute" : "minutes"}`);
    }
    if (seconds > 0 || parts.length === 0) {
      parts.push(`${String(seconds)} ${seconds === 1 ? "second" : "seconds"}`);
    }
    return parts.join(", ");
  }

  formatAccessibleDuration(totalSeconds: number): string {
    return DurationFormatter.formatAccessibleDuration(totalSeconds);
  }
}
