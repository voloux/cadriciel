export interface SignatureVectorPath {
  readonly d: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly strokeLinecap: "round";
  readonly strokeLinejoin: "round";
  readonly opacity?: number | undefined;
}
