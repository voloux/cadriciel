import type { PlatformFault } from "../../result-pipeline/index.js";

export type ControllerErrorUnion<TErrors extends readonly string[]> =
  | TErrors[number]
  | PlatformFault<TErrors[number]>;
