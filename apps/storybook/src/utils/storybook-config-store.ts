import { resolveConfig, validateConfig } from "@voloux/config";

import { defaultStorybookConfig } from "../constants/default-storybook-config.js";
import { flatControlsToVolouxConfig } from "./flat-controls-to-voloux-config.js";
import { volouxConfigToFlatControls } from "./voloux-config-to-flat-controls.js";

import type { VolouxConfig, VolouxPreset } from "@voloux/config";

import type { FlatConfigControls } from "../types/flat-config-controls.js";
import type { StorybookBackdropMode } from "../types/storybook-backdrop-mode.js";
import type { StorybookConfigSnapshot } from "../types/storybook-config-snapshot.js";

const STORAGE_KEY = "voloux.storybook.config.v1";

interface ToolbarValues {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: "standard" | "high" | "apca-strict";
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: "snappy" | "fluid" | "playful" | "calm" | "instant";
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
    color: { scheme: values.scheme, contrast: values.contrast },
    geometryScale: { density: values.density },
    layout: { direction: values.direction },
    motion: { profile: values.motionProfile },
  };
  return volouxConfigToFlatControls(resolveConfig(baseConfig));
}

function applyPresetChangePreservingBrand(
  current: FlatConfigControls,
  nextPreset: VolouxPreset,
): FlatConfigControls {
  const preserved = flatControlsToVolouxConfig(current);
  const resolved = resolveConfig({
    ...defaultStorybookConfig,
    preset: nextPreset,
    palette: preserved.palette,
    typography: preserved.typography,
    typographyScale: preserved.typographyScale,
    geometry: preserved.geometry,
    geometryScale: preserved.geometryScale,
    color: {
      scheme: current.colorScheme,
      contrast: current.contrastMode,
      chromaScale: current.chromaScale,
      semantic: preserved.color?.semantic,
      canvas: preserved.color?.canvas,
    },
    layout: { direction: current.direction },
    motion: { profile: current.motionProfile },
  });
  return volouxConfigToFlatControls(resolved);
}

function applyMotionProfilePatch(
  current: FlatConfigControls,
  nextProfile: ToolbarValues["motionProfile"],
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
      emit({ ...currentSnapshot, lastToolbarSignature: signature }, false);
      return;
    }

    let nextControls = currentSnapshot.controls;
    let nextBackdrop = currentSnapshot.backdropPreference;
    let changed = false;

    if (toolbarValues.preset !== previousToolbar.preset) {
      nextControls = applyPresetChangePreservingBrand(nextControls, toolbarValues.preset);
      changed = true;
    }
    if (toolbarValues.scheme !== previousToolbar.scheme) {
      nextControls = { ...nextControls, colorScheme: toolbarValues.scheme };
      changed = true;
    }
    if (toolbarValues.contrast !== previousToolbar.contrast) {
      nextControls = { ...nextControls, contrastMode: toolbarValues.contrast };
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
      nextControls = applyMotionProfilePatch(nextControls, toolbarValues.motionProfile);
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
