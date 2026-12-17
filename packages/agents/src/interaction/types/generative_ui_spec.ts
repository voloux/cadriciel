export interface GenerativeUiSpec {
  readonly format: "a2ui" | "open-json-ui" | "mcp-apps";
  readonly version: string;
  readonly root: {
    readonly component: string;
    readonly props?: Readonly<Record<string, unknown>>;
    readonly children?: ReadonlyArray<Readonly<Record<string, unknown>>>;
  };
}
