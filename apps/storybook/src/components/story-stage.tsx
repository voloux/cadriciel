import { useEffect, useMemo } from "react";

import { VolouxProvider } from "@voloux/ui";
import { resolveConfig } from "@voloux/ui/config";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../constants/ambient-mesh-background.js";
import { defaultStorybookConfig } from "../constants/default-storybook-config.js";
import { useStorybookConfigStore } from "../hooks/use-storybook-config-store.js";
import { flatControlsToVolouxConfig } from "../utils/flat-controls-to-voloux-config.js";
import { storybookConfigStore } from "../utils/storybook-config-store.js";
import { volouxConfigToFlatControls } from "../utils/voloux-config-to-flat-controls.js";
import { VolouxConfigStudio } from "./voloux-config-studio.js";

import type { CSSProperties, ReactElement, ReactNode } from "react";

import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "../types/flat-config-controls.js";
import type { StoryStageProps } from "../types/story-stage-props.js";

interface StageCanvasProps {
  readonly effectiveBackdrop: "canvas" | "ambient-mesh";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly viewMode: "story" | "docs";
  readonly fullWidth: boolean;
  readonly children: ReactNode;
}

function StageCanvas({
  effectiveBackdrop,
  direction,
  viewMode,
  fullWidth,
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
    return {
      minHeight: "100vh",
      padding: "24px 24px 80px 24px",
      boxSizing: "border-box",
      ...surfaceBackground,
    };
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
      <div
        style={
          fullWidth ? { width: "100%" } : { width: "100%", maxWidth: 1120, marginInline: "auto" }
        }
      >
        {children}
      </div>
    </main>
  );
}

function buildFallbackToolbarControls(
  props: Omit<StoryStageProps, "children" | "viewMode" | "fullWidth">,
): FlatConfigControls {
  const baseConfig: VolouxConfig = {
    ...defaultStorybookConfig,
    preset: props.preset,
    color: {
      scheme: props.scheme,
      ...(props.contrast === "preset" ? {} : { contrast: props.contrast }),
    },
    geometryScale: { density: props.density },
    layout: { direction: props.direction },
    ...(props.motionProfile === "preset" ? {} : { motion: { profile: props.motionProfile } }),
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
  fullWidth = false,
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
      const isTranslucent =
        activeConfig.preset === "liquid-glass" ||
        activeConfig.preset === "frosted-acrylic" ||
        activeConfig.surface?.material === "liquid-glass" ||
        activeConfig.surface?.material === "frosted";
      return isTranslucent ? "ambient-mesh" : "canvas";
    }
    return backdropPreference;
  }, [activeConfig.preset, activeConfig.surface?.material, backdropPreference]);

  return (
    <VolouxProvider config={activeConfig}>
      <StageCanvas
        effectiveBackdrop={effectiveBackdrop}
        direction={controls.direction}
        viewMode={viewMode}
        fullWidth={fullWidth}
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
