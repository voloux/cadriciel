import type { RuleDefinition } from "./rule_definition.js";

export interface VolouxPlugin {
  readonly meta: { readonly name: string; readonly version: string };
  readonly rules: {
    readonly "no-enum": RuleDefinition;
    readonly "naming-convention": RuleDefinition;
    readonly "single-declaration-per-file": RuleDefinition;
    readonly "file-naming": RuleDefinition;
    readonly "file-matches-export": RuleDefinition;
    readonly "folder-role-cohesion": RuleDefinition;
    readonly "mvc-architecture": RuleDefinition;
  };
}
