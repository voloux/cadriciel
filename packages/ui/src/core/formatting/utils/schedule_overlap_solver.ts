import type { ScheduleEventInput } from "../types/schedule_event_input.js";
import type { ScheduleLayoutItem } from "../types/schedule_layout_item.js";

export class ScheduleOverlapSolver {
  static partitionScheduleOverlaps(
    events: readonly ScheduleEventInput[],
    options?: { readonly snapIntervalMinutes?: number | undefined },
  ): readonly ScheduleLayoutItem[] {
    const snapInterval = options?.snapIntervalMinutes ?? 15;
    const normalized = events
      .map((event) => {
        const start = ScheduleOverlapSolver.#snapMinutes(event.startMinutes, snapInterval);
        const rawEnd = ScheduleOverlapSolver.#snapMinutes(event.endMinutes, snapInterval);
        const end = Math.max(start + snapInterval, rawEnd);
        return { id: event.id, startMinutes: start, endMinutes: end };
      })
      .toSorted((a, b) => {
        if (a.startMinutes !== b.startMinutes) {
          return a.startMinutes - b.startMinutes;
        }
        return b.endMinutes - a.endMinutes;
      });

    const clusters: ScheduleEventInput[][] = [];
    let currentCluster: ScheduleEventInput[] = [];
    let clusterEnd = Number.NEGATIVE_INFINITY;

    for (const item of normalized) {
      if (currentCluster.length === 0 || item.startMinutes < clusterEnd) {
        currentCluster.push(item);
        if (item.endMinutes > clusterEnd) {
          clusterEnd = item.endMinutes;
        }
      } else {
        clusters.push(currentCluster);
        currentCluster = [item];
        clusterEnd = item.endMinutes;
      }
    }
    if (currentCluster.length > 0) {
      clusters.push(currentCluster);
    }

    const output: ScheduleLayoutItem[] = [];

    for (const cluster of clusters) {
      const columnEndTimes: number[] = [];
      const assigned: Array<{ readonly item: ScheduleEventInput; readonly column: number }> = [];

      for (const item of cluster) {
        let chosenColumn = -1;
        for (let col = 0; col < columnEndTimes.length; col += 1) {
          const endAtCol = columnEndTimes[col];
          if (endAtCol !== undefined && endAtCol <= item.startMinutes) {
            chosenColumn = col;
            break;
          }
        }
        if (chosenColumn === -1) {
          chosenColumn = columnEndTimes.length;
          columnEndTimes.push(item.endMinutes);
        } else {
          columnEndTimes[chosenColumn] = item.endMinutes;
        }
        assigned.push({ item, column: chosenColumn });
      }

      const totalColumns = Math.max(1, columnEndTimes.length);
      for (const entry of assigned) {
        output.push({
          id: entry.item.id,
          startMinutes: entry.item.startMinutes,
          endMinutes: entry.item.endMinutes,
          column: entry.column,
          totalColumns,
        });
      }
    }

    return output;
  }

  static #snapMinutes(minutes: number, interval: number): number {
    if (interval <= 0) {
      return minutes;
    }
    return Math.round(minutes / interval) * interval;
  }

  partitionScheduleOverlaps(
    events: readonly ScheduleEventInput[],
    options?: { readonly snapIntervalMinutes?: number | undefined },
  ): readonly ScheduleLayoutItem[] {
    return ScheduleOverlapSolver.partitionScheduleOverlaps(events, options);
  }
}
