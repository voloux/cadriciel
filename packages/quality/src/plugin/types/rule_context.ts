import type { RuleReportDescriptor } from "./rule_report_descriptor.js";

export interface RuleContext {
  readonly filename?: string;
  readonly options?: readonly unknown[];
  readonly report: (descriptor: RuleReportDescriptor) => void;
}
