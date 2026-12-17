import type { BaseControlDefinition } from "./base_control_definition.ts";

export type ConfigControlDefinition =
  | (BaseControlDefinition & {
      readonly kind: "select";
      readonly options: ReadonlyArray<string | number>;
      readonly optionLabels?: Readonly<Record<string, string>> | undefined;
    })
  | (BaseControlDefinition & {
      readonly kind: "number";
      readonly min: number;
      readonly max: number;
      readonly sliderMax?: number | undefined;
      readonly step: number;
      readonly integer?: boolean | undefined;
      readonly unit?: string | undefined;
    })
  | (BaseControlDefinition & { readonly kind: "boolean" })
  | (BaseControlDefinition & { readonly kind: "color" })
  | (BaseControlDefinition & { readonly kind: "font-stack"; readonly fallback: readonly string[] })
  | (BaseControlDefinition & {
      readonly kind: "cubic-bezier";
      readonly fallback: readonly [number, number, number, number];
    })
  | (BaseControlDefinition & { readonly kind: "light-angle" })
  | (BaseControlDefinition & { readonly kind: "text"; readonly placeholder?: string | undefined });
