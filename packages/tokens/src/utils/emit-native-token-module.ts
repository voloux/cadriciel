import type { CompiledTokenSet } from "../types/compiled-token-set.js";

export function emitNativeTokenModule(tokens: CompiledTokenSet): string {
  const payload = JSON.stringify(
    {
      preset: tokens.config.preset,
      light: tokens.light,
      dark: tokens.dark,
      spacing: tokens.spacing,
      radii: tokens.radii,
      controlHeights: tokens.controlHeights,
      typography: tokens.typography,
      surface: tokens.config.surface,
      motion: tokens.config.motion,
      interaction: tokens.config.interaction,
    },
    null,
    2,
  );
  return `export const volouxNativeTokens = Object.freeze(${payload}) as const;\n`;
}
