export interface AudioWaveformPath {
  readonly d: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly strokeLinecap: "round";
  readonly animation?: string | undefined;
  readonly transition?: string | undefined;
  readonly transformOrigin?: string | undefined;
}
