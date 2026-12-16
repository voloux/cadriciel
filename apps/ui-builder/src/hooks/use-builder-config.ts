"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { resolveConfig } from "@voloux/ui/config";
import { auditTokenContrast, compileTokens } from "@voloux/ui/tokens";

import { defaultBuilderConfig } from "../constants/default-builder-config";
import { applyPresetToConfig } from "../utils/apply-preset-to-config";
import { materializeFullConfig } from "../utils/materialize-full-config";
import { parseImportedConfigJson } from "../utils/parse-imported-config-json";
import { setConfigPathValue } from "../utils/set-config-path-value";
import { unsetConfigPathValue } from "../utils/unset-config-path-value";

import type { VolouxConfig, VolouxPreset } from "@voloux/ui/config";

import type { BuilderBackdropMode } from "../types/builder-backdrop-mode";
import type { BuilderConfigState } from "../types/builder-config-state";
import type { BuilderImportStatus } from "../types/builder-import-status";
import type { BuilderViewportMode } from "../types/builder-viewport-mode";

const STORAGE_KEY = "voloux.ui-builder.config.v1";

interface PersistedSnapshot {
  readonly config: VolouxConfig;
  readonly backdropMode: BuilderBackdropMode;
  readonly viewportMode: BuilderViewportMode;
  readonly activeBrandId: string | undefined;
}

const DEFAULT_SNAPSHOT: PersistedSnapshot = {
  config: defaultBuilderConfig,
  backdropMode: "auto",
  viewportMode: "full",
  activeBrandId: "voloux",
};

const listeners = new Set<() => void>();
let cachedClientSnapshot: PersistedSnapshot | undefined = undefined;

function isBackdropMode(value: unknown): value is BuilderBackdropMode {
  return value === "auto" || value === "canvas" || value === "ambient-mesh";
}

function isViewportMode(value: unknown): value is BuilderViewportMode {
  return value === "full" || value === "desktop" || value === "tablet" || value === "mobile";
}

function readStoredSnapshot(): PersistedSnapshot {
  if (!("localStorage" in globalThis)) {
    return DEFAULT_SNAPSHOT;
  }
  try {
    const raw = globalThis.localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw.length === 0) {
      return DEFAULT_SNAPSHOT;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return DEFAULT_SNAPSHOT;
    }
    let config = defaultBuilderConfig;
    let activeBrandId: string | undefined = "voloux";
    if ("config" in parsed) {
      const imported = parseImportedConfigJson(JSON.stringify(parsed.config));
      if (imported.ok) {
        config = imported.config;
        activeBrandId = undefined;
      }
    }
    const backdropMode =
      "backdropMode" in parsed && isBackdropMode(parsed.backdropMode)
        ? parsed.backdropMode
        : "auto";
    const viewportMode =
      "viewportMode" in parsed && isViewportMode(parsed.viewportMode)
        ? parsed.viewportMode
        : "full";
    return { config, backdropMode, viewportMode, activeBrandId };
  } catch {
    return DEFAULT_SNAPSHOT;
  }
}

function getClientSnapshot(): PersistedSnapshot {
  cachedClientSnapshot ??= readStoredSnapshot();
  return cachedClientSnapshot;
}

function getServerSnapshot(): PersistedSnapshot {
  return DEFAULT_SNAPSHOT;
}

function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function writeSnapshot(next: PersistedSnapshot, persist: boolean): void {
  cachedClientSnapshot = next;
  if ("localStorage" in globalThis) {
    try {
      if (persist) {
        globalThis.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            config: next.config,
            backdropMode: next.backdropMode,
            viewportMode: next.viewportMode,
          }),
        );
      } else {
        globalThis.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or sandbox restrictions.
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function useBuilderConfig(): BuilderConfigState {
  const snapshot = useSyncExternalStore(subscribeStore, getClientSnapshot, getServerSnapshot);
  const [importStatus, setImportStatus] = useState<BuilderImportStatus | undefined>(undefined);

  const { config, backdropMode, viewportMode, activeBrandId } = snapshot;

  const resolvedConfig = useMemo(() => resolveConfig(config), [config]);
  const compiledTokens = useMemo(() => compileTokens(resolvedConfig), [resolvedConfig]);
  const auditEntries = useMemo(() => auditTokenContrast(compiledTokens), [compiledTokens]);
  const failedAuditCount = useMemo(
    () => auditEntries.filter((entry) => !entry.passed).length,
    [auditEntries],
  );

  const setBackdropMode = useCallback((next: BuilderBackdropMode): void => {
    const current = getClientSnapshot();
    writeSnapshot({ ...current, backdropMode: next }, true);
  }, []);

  const setViewportMode = useCallback((next: BuilderViewportMode): void => {
    const current = getClientSnapshot();
    writeSnapshot({ ...current, viewportMode: next }, true);
  }, []);

  const selectPreset = useCallback((nextPreset: VolouxPreset): void => {
    setImportStatus(undefined);
    const current = getClientSnapshot();
    writeSnapshot(
      {
        ...current,
        config: applyPresetToConfig(current.config, nextPreset),
        activeBrandId: undefined,
      },
      true,
    );
  }, []);

  const setFieldValue = useCallback((path: string, value: unknown): void => {
    setImportStatus(undefined);
    const current = getClientSnapshot();
    let nextConfig: VolouxConfig;
    if (path === "preset" && typeof value === "string") {
      const candidate = setConfigPathValue(current.config, "preset", value);
      nextConfig = applyPresetToConfig(current.config, candidate.preset);
    } else if (path === "motion.profile") {
      const clearedSprings = unsetConfigPathValue(current.config, "motion.springs");
      const clearedDuration = unsetConfigPathValue(clearedSprings, "motion.durationScale");
      nextConfig = setConfigPathValue(clearedDuration, path, value);
    } else {
      nextConfig = setConfigPathValue(current.config, path, value);
    }
    writeSnapshot({ ...current, config: nextConfig, activeBrandId: undefined }, true);
  }, []);

  const unsetFieldValue = useCallback((path: string): void => {
    setImportStatus(undefined);
    const current = getClientSnapshot();
    const segments = path.split(".");
    const nextConfig =
      segments.length === 4 && segments[0] === "motion" && segments[1] === "springs"
        ? unsetConfigPathValue(current.config, `motion.springs.${segments[2] ?? ""}`)
        : unsetConfigPathValue(current.config, path);
    writeSnapshot({ ...current, config: nextConfig, activeBrandId: undefined }, true);
  }, []);

  const selectBrandTheme = useCallback((brandId: string, nextConfig: VolouxConfig): void => {
    setImportStatus(undefined);
    const current = getClientSnapshot();
    writeSnapshot({ ...current, config: nextConfig, activeBrandId: brandId }, true);
  }, []);

  const importJsonString = useCallback((rawJson: string, sourceLabel?: string): boolean => {
    const result = parseImportedConfigJson(rawJson);
    if (!result.ok) {
      setImportStatus({ kind: "error", message: result.message, issues: result.issues });
      return false;
    }
    const current = getClientSnapshot();
    writeSnapshot({ ...current, config: result.config, activeBrandId: undefined }, true);
    setImportStatus({
      kind: "success",
      message:
        sourceLabel !== undefined && sourceLabel.length > 0
          ? `Imported ${sourceLabel} (${result.config.preset})`
          : `Applied valid Voloux config (${result.config.preset})`,
    });
    return true;
  }, []);

  const clearImportStatus = useCallback((): void => {
    setImportStatus(undefined);
  }, []);

  const resetConfig = useCallback((): void => {
    setImportStatus(undefined);
    writeSnapshot(DEFAULT_SNAPSHOT, false);
  }, []);

  const buildExportJson = useCallback(
    (mode: "clean" | "full"): string => {
      const payload =
        mode === "full"
          ? materializeFullConfig(resolvedConfig, config.geometry.radiusBase)
          : config;
      return `${JSON.stringify(payload, undefined, 2)}\n`;
    },
    [config, resolvedConfig],
  );

  return {
    config,
    resolvedConfig,
    compiledTokens,
    auditEntries,
    failedAuditCount,
    backdropMode,
    viewportMode,
    activeBrandId,
    importStatus,
    setBackdropMode,
    setViewportMode,
    setFieldValue,
    unsetFieldValue,
    selectPreset,
    selectBrandTheme,
    importJsonString,
    clearImportStatus,
    resetConfig,
    buildExportJson,
  };
}
