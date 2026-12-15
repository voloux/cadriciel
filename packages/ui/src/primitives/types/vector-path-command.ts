export interface VectorPathCommand {
  readonly d: string;
  readonly fill?: string | undefined;
  readonly fillRule?: "evenodd" | "nonzero" | undefined;
  readonly stroke?: string | undefined;
  readonly strokeWidth?: number | undefined;
  readonly strokeLinecap?: "butt" | "round" | "square" | undefined;
  readonly strokeLinejoin?: "miter" | "round" | "bevel" | undefined;
  readonly strokeDasharray?: string | number | undefined;
  readonly strokeDashoffset?: number | undefined;
  readonly opacity?: number | undefined;
  readonly transition?: string | undefined;
  readonly animation?: string | undefined;
  readonly transformOrigin?: string | undefined;
}
