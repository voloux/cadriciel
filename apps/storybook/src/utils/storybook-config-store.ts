import { resolveConfig, validateConfig } from "@voloux/ui/config";

import { defaultStorybookConfig } from "../constants/default-storybook-config.js";
import { flatControlsToVolouxConfig } from "./flat-controls-to-voloux-config.js";
import { volouxConfigToFlatControls } from "./voloux-config-to-flat-controls.js";

import type { VolouxConfig, VolouxPreset } from "@voloux/ui/config";

import type { FlatConfigControls } from "../types/flat-config-controls.js";
import type { StorybookBackdropMode } from "../types/storybook-backdrop-mode.js";
import type { StorybookConfigSnapshot } from "../types/storybook-config-snapshot.js";

const STORAGE_KEY = "voloux.storybook.config.v1";

type ToolbarContrast = "preset" | "standard" | "high" | "apca-strict";
type ToolbarMotionProfile = "preset" | "snappy" | "fluid" | "playful" | "calm" | "instant";

interface ToolbarValues {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: ToolbarContrast;
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: ToolbarMotionProfile;
  readonly backdrop: StorybookBackdropMode;
}

type Listener = () => void;

function isBackdropMode(value: unknown): value is StorybookBackdropMode {
  return value === "auto" || value === "canvas" || value === "ambient-mesh";
}

function buildToolbarSignature(values: ToolbarValues): string {
  return `${values.preset}|${values.scheme}|${values.contrast}|${values.density}|${values.direction}|${values.motionProfile}|${values.backdrop}`;
}

function buildToolbarControls(values: ToolbarValues): FlatConfigControls {
  const baseConfig: VolouxConfig = {
    ...defaultStorybookConfig,
    preset: values.preset,
    color: {
      scheme: values.scheme,
      ...(values.contrast === "preset" ? {} : { contrast: values.contrast }),
    },
    geometryScale: { density: values.density },
    layout: { direction: values.direction },
    ...(values.motionProfile === "preset" ? {} : { motion: { profile: values.motionProfile } }),
  };
  return volouxConfigToFlatControls(resolveConfig(baseConfig));
}

function applyPresetChangePreservingBrand(
  current: FlatConfigControls,
  nextPreset: VolouxPreset,
  toolbarContrast?: ToolbarContrast,
  toolbarMotionProfile?: ToolbarMotionProfile,
): FlatConfigControls {
  const preserved = flatControlsToVolouxConfig(current);
  const colorConfig: NonNullable<VolouxConfig["color"]> = {
    scheme: current.colorScheme,
    ...(toolbarContrast !== undefined && toolbarContrast !== "preset"
      ? { contrast: toolbarContrast }
      : {}),
    ...(preserved.color?.semantic !== undefined ? { semantic: preserved.color.semantic } : {}),
    ...(preserved.color?.canvas !== undefined ? { canvas: preserved.color.canvas } : {}),
    ...(preserved.color?.foregroundMuted !== undefined
      ? { foregroundMuted: preserved.color.foregroundMuted }
      : {}),
  };

  const resolved = resolveConfig({
    ...defaultStorybookConfig,
    preset: nextPreset,
    palette: preserved.palette,
    geometry: defaultStorybookConfig.geometry,
    geometryScale: { density: current.density },
    color: colorConfig,
    layout: { direction: current.direction },
    interaction: {
      ...(preserved.interaction?.haptics !== undefined
        ? { haptics: preserved.interaction.haptics }
        : {}),
      ...(preserved.interaction?.audio !== undefined ? { audio: preserved.interaction.audio } : {}),
      ...(preserved.interaction?.gestures !== undefined
        ? { gestures: preserved.interaction.gestures }
        : {}),
      ...(preserved.interaction?.dragAndDrop !== undefined
        ? { dragAndDrop: preserved.interaction.dragAndDrop }
        : {}),
      ...(preserved.interaction?.resizing !== undefined
        ? { resizing: preserved.interaction.resizing }
        : {}),
      ...(preserved.interaction?.scrubbing !== undefined
        ? { scrubbing: preserved.interaction.scrubbing }
        : {}),
    },
    ...(toolbarMotionProfile !== undefined && toolbarMotionProfile !== "preset"
      ? { motion: { profile: toolbarMotionProfile } }
      : {}),
  });
  return volouxConfigToFlatControls(resolved);
}

function applyMotionProfilePatch(
  current: FlatConfigControls,
  nextProfile: Exclude<ToolbarMotionProfile, "preset">,
): FlatConfigControls {
  const motionDefaults = volouxConfigToFlatControls(
    resolveConfig({ ...defaultStorybookConfig, motion: { profile: nextProfile } }),
  );
  return {
    ...current,
    motionProfile: nextProfile,
    durationScale: motionDefaults.durationScale,
    springMicroStiffness: motionDefaults.springMicroStiffness,
    springMicroDamping: motionDefaults.springMicroDamping,
    springMicroMass: motionDefaults.springMicroMass,
    springStandardStiffness: motionDefaults.springStandardStiffness,
    springStandardDamping: motionDefaults.springStandardDamping,
    springStandardMass: motionDefaults.springStandardMass,
    springExpressiveStiffness: motionDefaults.springExpressiveStiffness,
    springExpressiveDamping: motionDefaults.springExpressiveDamping,
    springExpressiveMass: motionDefaults.springExpressiveMass,
  };
}

function getSessionStorage(): Storage | undefined {
  try {
    return "sessionStorage" in globalThis ? globalThis.sessionStorage : undefined;
  } catch {
    return undefined;
  }
}

function readPersistedSnapshot(): StorybookConfigSnapshot {
  try {
    const storage = getSessionStorage();
    if (storage === undefined) {
      return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
    }
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null || raw.length === 0) {
      return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
    }
    const backdropPreference: StorybookBackdropMode =
      "backdropPreference" in parsed && isBackdropMode(parsed.backdropPreference)
        ? parsed.backdropPreference
        : "auto";
    if ("config" in parsed) {
      const validation = validateConfig(parsed.config);
      if (validation.ok) {
        return {
          controls: volouxConfigToFlatControls(validation.config),
          backdropPreference,
          lastToolbarSignature: undefined,
        };
      }
    }
    return { controls: undefined, backdropPreference, lastToolbarSignature: undefined };
  } catch {
    return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
  }
}

function persistSnapshot(snapshot: StorybookConfigSnapshot): void {
  try {
    const storage = getSessionStorage();
    if (storage === undefined) {
      return;
    }
    if (snapshot.controls === undefined) {
      storage.removeItem(STORAGE_KEY);
      return;
    }
    const payload = {
      config: flatControlsToVolouxConfig(snapshot.controls),
      backdropPreference: snapshot.backdropPreference,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

let currentSnapshot: StorybookConfigSnapshot = readPersistedSnapshot();
let lastToolbarValues: ToolbarValues | undefined = undefined;
const listeners = new Set<Listener>();

function emit(next: StorybookConfigSnapshot, shouldPersist: boolean): void {
  currentSnapshot = next;
  if (shouldPersist) {
    persistSnapshot(next);
  }
  for (const listener of listeners) {
    listener();
  }
}

interface StorybookConfigStore {
  readonly getSnapshot: () => StorybookConfigSnapshot;
  readonly subscribe: (listener: Listener) => () => void;
  readonly syncToolbar: (toolbarValues: ToolbarValues) => void;
  readonly setControls: (next: FlatConfigControls) => void;
  readonly setBackdropPreference: (nextBackdrop: StorybookBackdropMode) => void;
  readonly applyJsonConfig: (nextConfig: VolouxConfig) => void;
  readonly resetToToolbar: (toolbarValues: ToolbarValues) => void;
}

const storeInstance: StorybookConfigStore = {
  getSnapshot: (): StorybookConfigSnapshot => currentSnapshot,

  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  syncToolbar: (toolbarValues: ToolbarValues): void => {
    const signature = buildToolbarSignature(toolbarValues);
    if (signature === currentSnapshot.lastToolbarSignature) {
      return;
    }

    const previousToolbar = lastToolbarValues;
    lastToolbarValues = toolbarValues;

    if (currentSnapshot.controls === undefined) {
      emit(
        {
          controls: buildToolbarControls(toolbarValues),
          backdropPreference: toolbarValues.backdrop,
          lastToolbarSignature: signature,
        },
        false,
      );
      return;
    }

    if (previousToolbar === undefined) {
      const syncedControls =
        currentSnapshot.controls.colorScheme !== toolbarValues.scheme
          ? { ...currentSnapshot.controls, colorScheme: toolbarValues.scheme }
          : currentSnapshot.controls;
      emit(
        { ...currentSnapshot, controls: syncedControls, lastToolbarSignature: signature },
        false,
      );
      return;
    }

    let nextControls = currentSnapshot.controls;
    let nextBackdrop = currentSnapshot.backdropPreference;
    let changed = false;

    if (toolbarValues.preset !== previousToolbar.preset) {
      nextControls = applyPresetChangePreservingBrand(
        nextControls,
        toolbarValues.preset,
        toolbarValues.contrast,
        toolbarValues.motionProfile,
      );
      changed = true;
    }
    if (toolbarValues.scheme !== previousToolbar.scheme) {
      nextControls = { ...nextControls, colorScheme: toolbarValues.scheme };
      changed = true;
    }
    if (toolbarValues.contrast !== previousToolbar.contrast) {
      const nextContrast =
        toolbarValues.contrast === "preset"
          ? resolveConfig({
              ...defaultStorybookConfig,
              preset: nextControls.preset,
              color: { scheme: nextControls.colorScheme },
            }).color.contrast
          : toolbarValues.contrast;
      nextControls = { ...nextControls, contrastMode: nextContrast };
      changed = true;
    }
    if (toolbarValues.density !== previousToolbar.density) {
      nextControls = { ...nextControls, density: toolbarValues.density };
      changed = true;
    }
    if (toolbarValues.direction !== previousToolbar.direction) {
      nextControls = { ...nextControls, direction: toolbarValues.direction };
      changed = true;
    }
    if (toolbarValues.motionProfile !== previousToolbar.motionProfile) {
      const nextProfile =
        toolbarValues.motionProfile === "preset"
          ? resolveConfig({ ...defaultStorybookConfig, preset: nextControls.preset }).motion.profile
          : toolbarValues.motionProfile;
      nextControls = applyMotionProfilePatch(nextControls, nextProfile);
      changed = true;
    }
    if (toolbarValues.backdrop !== previousToolbar.backdrop) {
      nextBackdrop = toolbarValues.backdrop;
      changed = true;
    }

    emit(
      { controls: nextControls, backdropPreference: nextBackdrop, lastToolbarSignature: signature },
      changed,
    );
  },

  setControls: (next: FlatConfigControls): void => {
    const current = currentSnapshot.controls;
    const resolvedNext =
      current !== undefined && next.preset !== current.preset
        ? applyPresetChangePreservingBrand(next, next.preset)
        : next;
    emit({ ...currentSnapshot, controls: resolvedNext }, true);
  },

  setBackdropPreference: (nextBackdrop: StorybookBackdropMode): void => {
    emit({ ...currentSnapshot, backdropPreference: nextBackdrop }, true);
  },

  applyJsonConfig: (nextConfig: VolouxConfig): void => {
    const nextResolved = resolveConfig(nextConfig);
    emit({ ...currentSnapshot, controls: volouxConfigToFlatControls(nextResolved) }, true);
  },

  resetToToolbar: (toolbarValues: ToolbarValues): void => {
    lastToolbarValues = toolbarValues;
    const signature = buildToolbarSignature(toolbarValues);
    try {
      const storage = getSessionStorage();
      if (storage !== undefined) {
        storage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
    emit(
      {
        controls: buildToolbarControls(toolbarValues),
        backdropPreference: toolbarValues.backdrop,
        lastToolbarSignature: signature,
      },
      false,
    );
  },
};

export function storybookConfigStore(): StorybookConfigStore {
  return storeInstance;
}
