export interface TimePeriodSwitchProps {
  readonly isPm: boolean;
  readonly labels: Readonly<Record<"AM" | "PM", string>>;
  readonly disabled: boolean;
  readonly activeBackgroundColor: string;
  readonly activeColor: string;
  readonly trackBackgroundColor: string;
  readonly mutedColor: string;
  readonly fontSize: number;
  readonly paddingInline: number;
  readonly borderRadius: number;
  readonly testId?: string | undefined;
  readonly reducedMotion: boolean;
  readonly onSelectPeriod: (period: "AM" | "PM") => void;
}
