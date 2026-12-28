import { useMemo } from "react";

import { DevDiagnosticsController } from "@voloux/ui/core";

import { ThemeController } from "../../controllers/theme_controller.js";

import type { PartialVolouxConfig, VolouxConfig } from "@voloux/ui/config";

import type { ProviderTheme } from "../../types/provider_theme.js";
import type { VolouxContextValue } from "../../types/voloux_context_value.js";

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
  prefersContrastMore = false,
): ProviderTheme {
  const inputKey = input === undefined ? null : JSON.stringify(input);
  const parentSource = parent === null ? null : parent.sourceConfig;
  const parentConfig = parent === null ? null : parent.config;
  const parentTokens = parent === null ? null : parent.tokens;

  const theme = useMemo<ProviderTheme>(
    () =>
      ThemeController.resolveTheme(
        inputKey,
        parentSource,
        parentConfig,
        parentTokens,
        prefersContrastMore,
      ),
    [inputKey, parentSource, parentConfig, parentTokens, prefersContrastMore],
  );

  // Components can report misuse on their first render, so the setting has to apply before the
  // provider's children render. The switch is global: the outermost provider decides.
  if (parent === null) {
    DevDiagnosticsController.applyConfig(theme.config.interaction.diagnostics);
  }
  return theme;
}
