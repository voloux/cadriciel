import { BaseModel } from "@voloux/ui/core";

import type { VolouxProviderState } from "../types/voloux_provider_state.js";

export class VolouxProviderModel extends BaseModel<VolouxProviderState> {
  constructor(
    initialState: VolouxProviderState = { overridePropScheme: undefined, overrideScheme: null },
  ) {
    super(initialState);
  }

  setSchemeOverride(
    propScheme: "system" | "light" | "dark" | undefined,
    value: "system" | "light" | "dark",
  ): void {
    this.updateState((prev) =>
      prev.overridePropScheme === propScheme && prev.overrideScheme === value
        ? prev
        : { overridePropScheme: propScheme, overrideScheme: value },
    );
  }

  getActiveOverride(
    propScheme: "system" | "light" | "dark" | undefined,
  ): "system" | "light" | "dark" | null {
    const state = this.getState();
    return state.overrideScheme !== null && state.overridePropScheme === propScheme
      ? state.overrideScheme
      : null;
  }
}
