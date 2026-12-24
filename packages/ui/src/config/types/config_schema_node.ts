/**
 * Declarative description of one node of the `VolouxConfig` contract. The single schema tree in
 * `configSchema` drives both runtime validation (`ConfigController.validate`) and JSON Schema
 * generation (`ConfigController.generateJsonSchema`), so the two can never drift apart.
 */
export type ConfigSchemaNode =
  | {
      readonly kind: "object";
      readonly properties: Readonly<Record<string, ConfigSchemaNode>>;
      readonly required?: readonly string[] | undefined;
    }
  | {
      readonly kind: "enum";
      readonly values: readonly string[];
      readonly default?: string | undefined;
    }
  | { readonly kind: "const"; readonly value: string }
  | {
      readonly kind: "number";
      readonly min?: number | undefined;
      readonly max?: number | undefined;
      readonly integer?: boolean | undefined;
      /** String literals accepted in place of a number (for example `"pointer-reactive"`). */
      readonly literals?: readonly string[] | undefined;
      readonly default?: number | undefined;
    }
  | { readonly kind: "boolean"; readonly default?: boolean | undefined }
  | { readonly kind: "color" }
  | { readonly kind: "string"; readonly default?: string | undefined }
  /** A plain number, `px`, or `rem` length written as a string. */
  | { readonly kind: "length" }
  | { readonly kind: "fontStack" }
  | { readonly kind: "cubicBezier" };
