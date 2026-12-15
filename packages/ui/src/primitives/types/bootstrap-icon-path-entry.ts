export type BootstrapIconPathEntry =
  | string
  | readonly [string, "evenodd" | "nonzero"]
  | readonly [string, "evenodd" | "nonzero", number];
