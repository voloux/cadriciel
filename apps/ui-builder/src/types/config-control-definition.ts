import type { BuilderControlTab } from "./builder-control-tab.js";

interface BaseControlDefinition {
  readonly path: string;
  readonly resolvedPath?: string | undefined;
  readonly label: string;
  readonly group: string;
  readonly tab: Exclude<BuilderControlTab, "json-audit">;
  readonly optional?: boolean | undefined;
  readonly keywords?: readonly string[] | undefined;
}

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
  | (BaseControlDefinition & { readonly kind: "light-angle" });
