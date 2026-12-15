import { useEffect, useMemo } from "react";

import { resolveConfig } from "@voloux/config";
import { useColorScheme } from "@voloux/surface";
import { VolouxProvider } from "@voloux/ui";

import { ambientMeshBackground } from "../constants/ambient-mesh-background.js";
import { defaultStorybookConfig } from "../constants/default-storybook-config.js";
import { useStorybookConfigStore } from "../hooks/use-storybook-config-store.js";
import { flatControlsToVolouxConfig } from "../utils/flat-controls-to-voloux-config.js";
import { storybookConfigStore } from "../utils/storybook-config-store.js";
import { volouxConfigToFlatControls } from "../utils/voloux-config-to-flat-controls.js";
import { VolouxConfigStudio } from "./voloux-config-studio.js";

import type { CSSProperties, ReactElement, ReactNode } from "react";

import type { VolouxConfig } from "@voloux/config";

import type { FlatConfigControls } from "../types/flat-config-controls.js";
import type { StoryStageProps } from "../types/story-stage-props.js";

interface StageCanvasProps {
  readonly effectiveBackdrop: "canvas" | "ambient-mesh";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly viewMode: "story" | "docs";
  readonly children: ReactNode;
}

function StageCanvas({
  effectiveBackdrop,
  direction,
  viewMode,
  children,
}: StageCanvasProps): ReactElement {
  const resolvedScheme = useColorScheme();

  const surfaceBackground: CSSProperties = useMemo(() => {
    if (effectiveBackdrop === "ambient-mesh") {
      return {
        backgroundImage:
          resolvedScheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        color: "var(--vx-fg)",
      };
    }
    return { backgroundColor: "var(--vx-canvas)", color: "var(--vx-fg)" };
  }, [effectiveBackdrop, resolvedScheme]);

  const stageStyle: CSSProperties = useMemo(() => {
    if (viewMode === "docs") {
      return {
        minHeight: "auto",
        padding: 24,
        overflow: "visible",
        borderRadius: 12,
        boxSizing: "border-box",
        ...surfaceBackground,
      };
    }
    return { minHeight: "100vh", padding: 24, boxSizing: "border-box", ...surfaceBackground };
  }, [surfaceBackground, viewMode]);

  const dirAttr = direction === "auto" ? undefined : direction;

  if (viewMode === "docs") {
    return (
      <div style={stageStyle} dir={dirAttr}>
        {children}
      </div>
    );
  }

  return (
    <main style={stageStyle} dir={dirAttr}>
      {children}
    </main>
  );
}

function buildFallbackToolbarControls(
  props: Omit<StoryStageProps, "children" | "viewMode">,
): FlatConfigControls {
  const baseConfig: VolouxConfig = {
    ...defaultStorybookConfig,
    preset: props.preset,
    color: { scheme: props.scheme, contrast: props.contrast },
    geometryScale: { density: props.density },
    layout: { direction: props.direction },
    motion: { profile: props.motionProfile },
  };
  return volouxConfigToFlatControls(resolveConfig(baseConfig));
}

export function StoryStage({
  preset,
  scheme,
  contrast,
  density,
  direction,
  motionProfile,
  backdrop,
  viewMode = "story",
  children,
}: StoryStageProps): ReactElement {
  const snapshot = useStorybookConfigStore();

  useEffect(() => {
    storybookConfigStore().syncToolbar({
      preset,
      scheme,
      contrast,
      density,
      direction,
      motionProfile,
      backdrop,
    });
  }, [preset, scheme, contrast, density, direction, motionProfile, backdrop]);

  const fallbackControls = useMemo(
    () =>
      buildFallbackToolbarControls({
        preset,
        scheme,
        contrast,
        density,
        direction,
        motionProfile,
        backdrop,
      }),
    [preset, scheme, contrast, density, direction, motionProfile, backdrop],
  );

  const controls = snapshot.controls ?? fallbackControls;
  const backdropPreference = snapshot.backdropPreference;

  const activeConfig = useMemo(() => flatControlsToVolouxConfig(controls), [controls]);

  const effectiveBackdrop: "canvas" | "ambient-mesh" = useMemo(() => {
    if (backdropPreference === "auto") {
      const isGlass =
        activeConfig.preset === "liquid-glass" || activeConfig.surface?.material === "liquid-glass";
      return isGlass ? "ambient-mesh" : "canvas";
    }
    return backdropPreference;
  }, [activeConfig.preset, activeConfig.surface?.material, backdropPreference]);

  return (
    <VolouxProvider config={activeConfig}>
      <StageCanvas
        effectiveBackdrop={effectiveBackdrop}
        direction={controls.direction}
        viewMode={viewMode}
      >
        {children}
      </StageCanvas>
      {viewMode === "story" ? (
        <VolouxConfigStudio
          controls={controls}
          config={activeConfig}
          backdrop={backdropPreference}
          onChangeControls={(next) => {
            storybookConfigStore().setControls(next);
          }}
          onChangeBackdrop={(nextBackdrop) => {
            storybookConfigStore().setBackdropPreference(nextBackdrop);
          }}
          onApplyJsonConfig={(nextConfig) => {
            storybookConfigStore().applyJsonConfig(nextConfig);
          }}
          onResetPreset={() => {
            storybookConfigStore().resetToToolbar({
              preset,
              scheme,
              contrast,
              density,
              direction,
              motionProfile,
              backdrop,
            });
          }}
        />
      ) : undefined}
    </VolouxProvider>
  );
}
