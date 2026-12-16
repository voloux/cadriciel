"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { validPresets } from "@voloux/ui/config";

import { builderBrandThemes } from "../constants/builder-brand-themes";
import { configControlCatalog } from "../constants/config-control-catalog";
import { ConfigControlRow } from "./config-control-row";
import { ConfigJsonAuditPanel } from "./config-json-audit-panel";

import type { ChangeEvent, PointerEvent, ReactElement } from "react";

import type { VolouxPreset } from "@voloux/ui/config";

import type { BuilderBackdropMode } from "../types/builder-backdrop-mode";
import type { BuilderControlTab } from "../types/builder-control-tab";
import type { BuilderViewportMode } from "../types/builder-viewport-mode";
import type { ConfigControlDefinition } from "../types/config-control-definition";
import type { ConfigSidebarProps } from "../types/config-sidebar-props";

const TABS: ReadonlyArray<{ readonly id: BuilderControlTab; readonly label: string }> = [
  { id: "presets-color", label: "Color" },
  { id: "surface", label: "Surface" },
  { id: "type-geo", label: "Type & Geo" },
  { id: "motion", label: "Motion" },
  { id: "interaction", label: "Interaction" },
  { id: "layout-defaults", label: "Layout & Defaults" },
  { id: "json-audit", label: "JSON & Audit" },
];

const BACKDROP_OPTIONS: ReadonlyArray<{
  readonly id: BuilderBackdropMode;
  readonly label: string;
}> = [
  { id: "auto", label: "Auto" },
  { id: "canvas", label: "Flat" },
  { id: "ambient-mesh", label: "Mesh" },
];

const VIEWPORT_OPTIONS: ReadonlyArray<{
  readonly id: BuilderViewportMode;
  readonly label: string;
}> = [
  { id: "full", label: "Full" },
  { id: "desktop", label: "1280" },
  { id: "tablet", label: "820" },
  { id: "mobile", label: "412" },
];

const PRESET_SHORT_LABELS: Readonly<Record<VolouxPreset, string>> = {
  flat: "Flat",
  elevated: "Elevated",
  "liquid-glass": "Liquid Glass",
  outlined: "Outlined",
  soft: "Soft",
  neumorphic: "Neumorphic",
  brutalist: "Brutalist",
  "high-contrast": "High Contrast",
  claymorphic: "Claymorphic",
  "neo-brutalist": "Neo-Brutalist",
  bento: "Bento",
  "frosted-acrylic": "Frosted",
  skeuomorphic: "Skeuomorphic",
  "cyber-neon": "Cyber Neon",
  editorial: "Editorial",
  terminal: "Terminal",
};

function groupControls(
  items: readonly ConfigControlDefinition[],
): ReadonlyArray<{ readonly group: string; readonly items: readonly ConfigControlDefinition[] }> {
  const order: string[] = [];
  const buckets = new Map<string, ConfigControlDefinition[]>();
  for (const item of items) {
    const existing = buckets.get(item.group);
    if (existing !== undefined) {
      existing.push(item);
    } else {
      order.push(item.group);
      buckets.set(item.group, [item]);
    }
  }
  return order.map((group) => ({ group, items: buckets.get(group) ?? [] }));
}

export function ConfigSidebar({
  state,
  collapsed,
  widthPx,
  onToggleCollapse,
  onResizeWidth,
}: ConfigSidebarProps): ReactElement {
  const [activeTab, setActiveTab] = useState<BuilderControlTab>("presets-color");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tabRefs = useRef<Partial<Record<BuilderControlTab, HTMLButtonElement | null>>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    if (normalizedQuery.length > 0) {
      const matched = configControlCatalog.filter((item) => {
        const haystack = [item.label, item.group, item.path, ...(item.keywords ?? [])]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      });
      return groupControls(matched);
    }
    if (activeTab === "json-audit") {
      return [];
    }
    return groupControls(configControlCatalog.filter((item) => item.tab === activeTab));
  }, [activeTab, normalizedQuery]);

  const { importJsonString } = state;

  const handleImportFile = useCallback(
    (file: File): void => {
      const readAndApply = async (): Promise<void> => {
        const text = await file.text();
        const ok = importJsonString(text, file.name);
        if (!ok) {
          setActiveTab("json-audit");
        }
      };
      void readAndApply();
    },
    [importJsonString],
  );

  useEffect(() => {
    const node = sidebarRef.current;
    if (node === null || collapsed) {
      return;
    }

    const onDragOver = (event: globalThis.DragEvent): void => {
      event.preventDefault();
      setIsDraggingFile(true);
    };
    const onDragLeave = (event: globalThis.DragEvent): void => {
      const related = event.relatedTarget;
      if (!(related instanceof Node) || !node.contains(related)) {
        setIsDraggingFile(false);
      }
    };
    const onDrop = (event: globalThis.DragEvent): void => {
      event.preventDefault();
      setIsDraggingFile(false);
      const file = event.dataTransfer?.files[0];
      if (file !== undefined) {
        handleImportFile(file);
      }
    };

    node.addEventListener("dragover", onDragOver);
    node.addEventListener("dragleave", onDragLeave);
    node.addEventListener("drop", onDrop);
    return () => {
      node.removeEventListener("dragover", onDragOver);
      node.removeEventListener("dragleave", onDragLeave);
      node.removeEventListener("drop", onDrop);
    };
  }, [collapsed, handleImportFile]);

  const handleDownloadJson = (mode: "clean" | "full"): void => {
    const jsonText = state.buildExportJson(mode);
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download =
      mode === "full"
        ? `voloux-${state.config.preset}.full.config.json`
        : `voloux-${state.config.preset}.config.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file !== undefined) {
      handleImportFile(file);
    }
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
  };

  const handleResizePointerDown = (event: PointerEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = widthPx;
    const handleMove = (moveEvent: globalThis.PointerEvent): void => {
      const delta = moveEvent.clientX - startX;
      onResizeWidth(Math.max(300, Math.min(540, startWidth + delta)));
    };
    const handleUp = (): void => {
      globalThis.removeEventListener("pointermove", handleMove);
      globalThis.removeEventListener("pointerup", handleUp);
    };
    globalThis.addEventListener("pointermove", handleMove);
    globalThis.addEventListener("pointerup", handleUp);
  };

  if (collapsed) {
    return (
      <aside
        className="studio-sidebar studio-sidebar-collapsed"
        aria-label="Voloux Config Controls"
      >
        <button
          type="button"
          className="studio-collapse-rail-btn"
          aria-label="Expand configuration panel"
          title="Expand configuration panel"
          onClick={onToggleCollapse}
        >
          <span>»</span>
        </button>
        <span className="studio-rail-label">UI Builder</span>
        <span
          className={
            state.failedAuditCount === 0
              ? "studio-rail-dot studio-rail-dot-pass"
              : "studio-rail-dot studio-rail-dot-fail"
          }
          title={
            state.failedAuditCount === 0
              ? "Contrast audit passing"
              : `${state.failedAuditCount} contrast failures`
          }
        />
      </aside>
    );
  }

  return (
    <aside
      ref={sidebarRef}
      className={isDraggingFile ? "studio-sidebar dragging" : "studio-sidebar"}
      style={{ width: widthPx }}
      aria-label="Voloux UI Configuration Panel"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        aria-label="Import Voloux configuration JSON file"
        onChange={handleFileChange}
        style={{ display: "none" }}
      />

      {isDraggingFile ? (
        <div className="studio-drop-overlay" aria-live="polite">
          <div className="studio-drop-card">
            <strong>Drop Voloux config JSON</strong>
            <span>Validates and applies directly to the live site</span>
          </div>
        </div>
      ) : null}

      <header className="studio-header">
        <div className="studio-header-top">
          <div className="studio-brand-row">
            <span className="studio-logo-mark" aria-hidden="true">
              V
            </span>
            <div>
              <h1 className="studio-title">Voloux UI Builder</h1>
              <div className="studio-subtitle">
                <span>{PRESET_SHORT_LABELS[state.config.preset]}</span>
                <span>·</span>
                <button
                  type="button"
                  className={
                    state.failedAuditCount === 0
                      ? "studio-contrast-link pass"
                      : "studio-contrast-link fail"
                  }
                  onClick={() => {
                    setSearchQuery("");
                    setActiveTab("json-audit");
                  }}
                >
                  {state.failedAuditCount === 0
                    ? `Contrast OK (${state.auditEntries.length})`
                    : `${state.failedAuditCount} Contrast Fails`}
                </button>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="studio-icon-btn"
            aria-label="Collapse configuration panel"
            title="Collapse panel"
            onClick={onToggleCollapse}
          >
            «
          </button>
        </div>

        <div className="studio-primary-actions">
          <button
            type="button"
            className="studio-btn-primary"
            onClick={() => {
              handleDownloadJson("clean");
            }}
          >
            Save JSON
          </button>
          <button
            type="button"
            className="studio-btn-secondary"
            onClick={() => {
              fileInputRef.current?.click();
            }}
          >
            Import JSON
          </button>
          <button
            type="button"
            className="studio-btn-ghost"
            onClick={() => {
              state.resetConfig();
            }}
          >
            Reset
          </button>
        </div>

        {state.importStatus !== undefined && activeTab !== "json-audit" ? (
          <div
            role={state.importStatus.kind === "error" ? "alert" : "status"}
            className={
              state.importStatus.kind === "error"
                ? "studio-status-banner error"
                : "studio-status-banner success"
            }
          >
            <span>{state.importStatus.message}</span>
            <button
              type="button"
              className="studio-reset-chip"
              aria-label="Dismiss status message"
              onClick={state.clearImportStatus}
            >
              ×
            </button>
          </div>
        ) : null}

        <div className="studio-quick-bar">
          <div className="studio-quick-cell">
            <span className="studio-micro-label">Scheme</span>
            <fieldset className="studio-segmented-mini" aria-label="Color scheme">
              {(["light", "dark", "system"] as const).map((scheme) => (
                <button
                  key={scheme}
                  type="button"
                  className={
                    state.resolvedConfig.color.scheme === scheme
                      ? "studio-seg-btn active"
                      : "studio-seg-btn"
                  }
                  onClick={() => {
                    state.setFieldValue("color.scheme", scheme);
                  }}
                >
                  {scheme}
                </button>
              ))}
            </fieldset>
          </div>

          <div className="studio-quick-cell">
            <span className="studio-micro-label">Backdrop</span>
            <fieldset className="studio-segmented-mini" aria-label="Stage backdrop">
              {BACKDROP_OPTIONS.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={
                    state.backdropMode === mode.id ? "studio-seg-btn active" : "studio-seg-btn"
                  }
                  onClick={() => {
                    state.setBackdropMode(mode.id);
                  }}
                >
                  {mode.label}
                </button>
              ))}
            </fieldset>
          </div>

          <div className="studio-quick-cell">
            <span className="studio-micro-label">Viewport</span>
            <fieldset className="studio-segmented-mini" aria-label="Preview viewport width">
              {VIEWPORT_OPTIONS.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  className={
                    state.viewportMode === vp.id ? "studio-seg-btn active" : "studio-seg-btn"
                  }
                  onClick={() => {
                    state.setViewportMode(vp.id);
                  }}
                >
                  {vp.label}
                </button>
              ))}
            </fieldset>
          </div>
        </div>

        <div className="studio-search-row">
          <label className="studio-sr-only" htmlFor="studio-settings-search">
            Filter configuration settings
          </label>
          <input
            id="studio-settings-search"
            type="search"
            className="studio-input"
            placeholder={`Search all ${configControlCatalog.length} settings...`}
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
            }}
          />
          {searchQuery.length > 0 ? (
            <button
              type="button"
              className="studio-reset-chip"
              onClick={() => {
                setSearchQuery("");
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </header>

      <div className="studio-tablist" role="tablist" aria-label="Configuration categories">
        {TABS.map((tab, index) => {
          const selected = activeTab === tab.id && normalizedQuery.length === 0;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              id={`builder-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`builder-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={selected ? "studio-tab active" : "studio-tab"}
              onClick={() => {
                setSearchQuery("");
                setActiveTab(tab.id);
              }}
              onKeyDown={(event) => {
                if (
                  event.key !== "ArrowRight" &&
                  event.key !== "ArrowLeft" &&
                  event.key !== "Home" &&
                  event.key !== "End"
                ) {
                  return;
                }
                event.preventDefault();
                let nextIndex: number;
                if (event.key === "ArrowRight") {
                  nextIndex = (index + 1) % TABS.length;
                } else if (event.key === "ArrowLeft") {
                  nextIndex = (index - 1 + TABS.length) % TABS.length;
                } else if (event.key === "Home") {
                  nextIndex = 0;
                } else {
                  nextIndex = TABS.length - 1;
                }
                const nextTab = TABS[nextIndex];
                if (nextTab !== undefined) {
                  setSearchQuery("");
                  setActiveTab(nextTab.id);
                  tabRefs.current[nextTab.id]?.focus();
                }
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        className="studio-body"
        role="tabpanel"
        id={`builder-panel-${activeTab}`}
        aria-labelledby={`builder-tab-${activeTab}`}
      >
        {normalizedQuery.length === 0 && activeTab === "presets-color" ? (
          <>
            <section className="studio-section-block">
              <h3 className="studio-group-heading">Brand Themes (1-Click)</h3>
              <div className="studio-pill-grid">
                {builderBrandThemes.map((theme) => {
                  const active = state.activeBrandId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      className={active ? "studio-pill active" : "studio-pill"}
                      onClick={() => {
                        state.selectBrandTheme(theme.id, theme.config);
                      }}
                    >
                      <span
                        className="studio-swatch-dot"
                        style={{ backgroundColor: theme.config.palette.brand }}
                        aria-hidden="true"
                      />
                      <span>{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="studio-section-block">
              <h3 className="studio-group-heading">16 Visual Presets</h3>
              <div className="studio-preset-grid">
                {validPresets.map((preset) => {
                  const active =
                    state.config.preset === preset && state.activeBrandId === undefined;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      className={active ? "studio-preset-btn active" : "studio-preset-btn"}
                      onClick={() => {
                        state.selectPreset(preset);
                      }}
                    >
                      {PRESET_SHORT_LABELS[preset]}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : null}

        {normalizedQuery.length === 0 && activeTab === "json-audit" ? (
          <ConfigJsonAuditPanel
            config={state.config}
            resolvedConfig={state.resolvedConfig}
            compiledTokens={state.compiledTokens}
            auditEntries={state.auditEntries}
            failedAuditCount={state.failedAuditCount}
            importStatus={state.importStatus}
            onBuildExportJson={state.buildExportJson}
            onDownloadJson={handleDownloadJson}
            onTriggerFileImport={() => {
              fileInputRef.current?.click();
            }}
            onImportJsonString={state.importJsonString}
          />
        ) : null}

        {visibleGroups.length === 0 && normalizedQuery.length > 0 ? (
          <div className="studio-empty-search">
            No settings matched <strong>{searchQuery}</strong>.
          </div>
        ) : null}

        {visibleGroups.map((section) => (
          <section key={section.group} className="studio-section-block">
            <h3 className="studio-group-heading">{section.group}</h3>
            <div className="studio-control-list">
              {section.items.map((item) => (
                <ConfigControlRow
                  key={item.path}
                  definition={item}
                  config={state.config}
                  resolvedConfig={state.resolvedConfig}
                  compiledTokens={state.compiledTokens}
                  onSetValue={state.setFieldValue}
                  onUnsetValue={state.unsetFieldValue}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <button
        type="button"
        aria-label="Resize configuration panel"
        className="studio-resize-handle"
        onPointerDown={handleResizePointerDown}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            onResizeWidth(Math.max(300, widthPx - 16));
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            onResizeWidth(Math.min(540, widthPx + 16));
          }
        }}
      />
    </aside>
  );
}
