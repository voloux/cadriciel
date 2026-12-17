import type { ClockPort } from "../../domain/index.js";

export interface ConformanceSuiteOptions {
  readonly namespacePrefix?: string | undefined;
  readonly cleanup?: boolean | undefined;
  readonly clock?: ClockPort | undefined;
  readonly seed?: number | undefined;
  readonly filter?: readonly string[] | ((caseName: string) => boolean) | undefined;
}
