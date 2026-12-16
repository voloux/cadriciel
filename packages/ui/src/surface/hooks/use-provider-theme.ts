import { useMemo } from "react";

import { resolveConfig } from "@voloux/ui/config";
import { compileTokens } from "@voloux/ui/tokens";

import { parseProviderConfig } from "../utils/parse-provider-config.js";
import { resolveProviderSource } from "../utils/resolve-provider-source.js";

import type { PartialVolouxConfig, VolouxConfig } from "@voloux/ui/config";

import type { ProviderTheme } from "../types/provider-theme.js";
import type { VolouxContextValue } from "../types/voloux-context-value.js";

/**
 * Resolves the source config, resolved config, and compiled tokens for a provider.
 *
 * The `config` prop is keyed structurally (by its serialized form) rather than by identity, so an
 * inline object literal that is re-created on every render does not recompile tokens or invalidate
 * the context for the whole subtree. A provider without its own `config` reuses the parent's
 * compiled tokens outright.
 */
export function useProviderTheme(
  input: VolouxConfig | PartialVolouxConfig | undefined,
  parent: VolouxContextValue | null,
): ProviderTheme {
  const inputKey = input === undefined ? null : JSON.stringify(input);
  const parentSource = parent === null ? null : parent.sourceConfig;
  const parentConfig = parent === null ? null : parent.config;
  const parentTokens = parent === null ? null : parent.tokens;

  return useMemo<ProviderTheme>(() => {
    const parsedInput = inputKey === null ? undefined : parseProviderConfig(inputKey);
    if (
      parsedInput === undefined &&
      parentSource !== null &&
      parentConfig !== null &&
      parentTokens !== null
    ) {
      return { sourceConfig: parentSource, config: parentConfig, tokens: parentTokens };
    }
    const sourceConfig = resolveProviderSource(parsedInput, parentSource);
    const config = resolveConfig(sourceConfig);
    return { sourceConfig, config, tokens: compileTokens(config) };
  }, [inputKey, parentSource, parentConfig, parentTokens]);
}
