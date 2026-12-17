export interface ScheduleEventKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}
