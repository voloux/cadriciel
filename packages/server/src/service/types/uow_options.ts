import type { IsolationLevel } from "../../ports/index.js";

export interface UowOptions {
  readonly isolation?: IsolationLevel;
  readonly propagation?: "required" | "requiresNew";
}
