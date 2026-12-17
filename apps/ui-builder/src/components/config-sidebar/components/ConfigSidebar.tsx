"use client";

import { useEffect, useMemo, useRef } from "react";

import { validPresets } from "@voloux/ui/config";
import { useMvcController } from "@voloux/ui/core";

import { builderBrandThemes, configControlCatalog } from "../../../builder-config/index.ts";
import { ConfigControlRow } from "../../config-control-row/index.ts";
import { ConfigJsonAuditPanel } from "../../config-json-audit-panel/index.ts";
import { sidebarBackdropOptions } from "../constants/sidebar_backdrop_options.ts";
import { sidebarPresetShortLabels } from "../constants/sidebar_preset_short_labels.ts";
import { sidebarTabs } from "../constants/sidebar_tabs.ts";
import { sidebarViewportOptions } from "../constants/sidebar_viewport_options.ts";
import { ConfigSidebarController } from "../controllers/config_sidebar_controller.ts";

import type { ChangeEvent, PointerEvent, ReactElement } from "react";

import type { BuilderControlTab } from "../../../builder-config/index.ts";
import type { ConfigSidebarProps } from "../types/config_sidebar_props.ts";
import type { ConfigSidebarState } from "../types/config_sidebar_state.ts";

export function ConfigSidebar({
  configState,
  configController,
  collapsed,
  widthPx,
  onToggleCollapse,
  onResizeWidth,
}: ConfigSidebarProps): ReactElement {
  const [state, controller] = useMvcController<ConfigSidebarState, ConfigSidebarController>(
    () => new ConfigSidebarController(),
  );

  const sidebarRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tabRefs = useRef<Partial<Record<BuilderControlTab, HTMLButtonElement | null>>>({});

  const normalizedQuery = state.searchQuery.trim().toLowerCase();

  const visibleGroups = useMemo(
    () => ConfigSidebarController.resolveVisibleGroups(state.activeTab, normalizedQuery),
    [state.activeTab, normalizedQuery],
  );

  useEffect(() => {
    const node = sidebarRef.current;
    if (node === null || collapsed) {
      return;
    }

    const onDragOver = (event: globalThis.DragEvent): void => {
      event.preventDefault();
      controller.setIsDraggingFile(true);
    };
    const onDragLeave = (event: globalThis.DragEvent): void => {
      const related = event.relatedTarget;
      if (!(related instanceof Node) || !node.contains(related)) {
        controller.setIsDraggingFile(false);
      }
    };
    const onDrop = (event: globalThis.DragEvent): void => {
      event.preventDefault();
      controller.setIsDraggingFile(false);
      const file = event.dataTransfer?.files[0];
      if (file !== undefined) {
        controller.importFile(file, configController);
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
  }, [collapsed, configController, controller]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file !== undefined) {
      controller.importFile(file, configController);
    }
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
  };

  const handleResizePointerDown = (event: PointerEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    controller.startResizeDrag(event.clientX, widthPx, onResizeWidth);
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
            configState.failedAuditCount === 0
              ? "studio-rail-dot studio-rail-dot-pass"
              : "studio-rail-dot studio-rail-dot-fail"
          }
          title={
            configState.failedAuditCount === 0
              ? "Contrast audit passing"
              : `${configState.failedAuditCount} contrast failures`
          }
        />
      </aside>
    );
  }

  return (
    <aside
      ref={sidebarRef}
      className={state.isDraggingFile ? "studio-sidebar dragging" : "studio-sidebar"}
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

      {state.isDraggingFile ? (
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
                <span>{sidebarPresetShortLabels[configState.config.preset]}</span>
                <span>·</span>
                <button
                  type="button"
                  className={
                    configState.failedAuditCount === 0
                      ? "studio-contrast-link pass"
                      : "studio-contrast-link fail"
                  }
                  onClick={() => {
                    controller.selectTab("json-audit");
                  }}
                >
                  {configState.failedAuditCount === 0
                    ? `Contrast OK (${configState.auditEntries.length})`
                    : `${configState.failedAuditCount} Contrast Fails`}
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
              controller.downloadJson("clean", configController, configState.config.preset);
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
              configController.resetConfig();
            }}
          >
            Reset
          </button>
        </div>

        {configState.importStatus !== undefined && state.activeTab !== "json-audit" ? (
          <div
            role={configState.importStatus.kind === "error" ? "alert" : "status"}
            className={
              configState.importStatus.kind === "error"
                ? "studio-status-banner error"
                : "studio-status-banner success"
            }
          >
            <span>{configState.importStatus.message}</span>
            <button
              type="button"
              className="studio-reset-chip"
              aria-label="Dismiss status message"
              onClick={() => {
                configController.clearImportStatus();
              }}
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
                    configState.resolvedConfig.color.scheme === scheme
                      ? "studio-seg-btn active"
                      : "studio-seg-btn"
                  }
                  onClick={() => {
                    configController.setFieldValue("color.scheme", scheme);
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
              {sidebarBackdropOptions.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={
                    configState.backdropMode === mode.id
                      ? "studio-seg-btn active"
                      : "studio-seg-btn"
                  }
                  onClick={() => {
                    configController.setBackdropMode(mode.id);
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
              {sidebarViewportOptions.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  className={
                    configState.viewportMode === vp.id ? "studio-seg-btn active" : "studio-seg-btn"
                  }
                  onClick={() => {
                    configController.setViewportMode(vp.id);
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
            value={state.searchQuery}
            onChange={(event) => {
              controller.setSearchQuery(event.target.value);
            }}
          />
          {state.searchQuery.length > 0 ? (
            <button
              type="button"
              className="studio-reset-chip"
              onClick={() => {
                controller.setSearchQuery("");
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </header>

      <div className="studio-tablist" role="tablist" aria-label="Configuration categories">
        {sidebarTabs.map((tab, index) => {
          const selected = state.activeTab === tab.id && normalizedQuery.length === 0;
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
                controller.selectTab(tab.id);
              }}
              onKeyDown={(event) => {
                const nextIndex = ConfigSidebarController.resolveNextTabIndex(index, event.key);
                if (nextIndex === undefined) {
                  return;
                }
                event.preventDefault();
                const nextTab = sidebarTabs[nextIndex];
                if (nextTab !== undefined) {
                  controller.selectTab(nextTab.id);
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
        id={`builder-panel-${state.activeTab}`}
        aria-labelledby={`builder-tab-${state.activeTab}`}
      >
        {normalizedQuery.length === 0 && state.activeTab === "presets-color" ? (
          <>
            <section className="studio-section-block">
              <h3 className="studio-group-heading">Brand Themes (1-Click)</h3>
              <div className="studio-pill-grid">
                {builderBrandThemes.map((theme) => {
                  const active = configState.activeBrandId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      className={active ? "studio-pill active" : "studio-pill"}
                      onClick={() => {
                        configController.selectBrandTheme(theme.id, theme.config);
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
                    configState.config.preset === preset && configState.activeBrandId === undefined;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      className={active ? "studio-preset-btn active" : "studio-preset-btn"}
                      onClick={() => {
                        configController.selectPreset(preset);
                      }}
                    >
                      {sidebarPresetShortLabels[preset]}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : null}

        {normalizedQuery.length === 0 && state.activeTab === "json-audit" ? (
          <ConfigJsonAuditPanel
            config={configState.config}
            resolvedConfig={configState.resolvedConfig}
            compiledTokens={configState.compiledTokens}
            auditEntries={configState.auditEntries}
            failedAuditCount={configState.failedAuditCount}
            importStatus={configState.importStatus}
            onBuildExportJson={(mode) => configController.buildExportJson(mode)}
            onDownloadJson={(mode) => {
              controller.downloadJson(mode, configController, configState.config.preset);
            }}
            onTriggerFileImport={() => {
              fileInputRef.current?.click();
            }}
            onImportJsonString={(rawJson, sourceLabel) =>
              configController.importJsonString(rawJson, sourceLabel)
            }
          />
        ) : null}

        {visibleGroups.length === 0 && normalizedQuery.length > 0 ? (
          <div className="studio-empty-search">
            No settings matched <strong>{state.searchQuery}</strong>.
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
                  config={configState.config}
                  resolvedConfig={configState.resolvedConfig}
                  compiledTokens={configState.compiledTokens}
                  onSetValue={(path, value) => {
                    configController.setFieldValue(path, value);
                  }}
                  onUnsetValue={(path) => {
                    configController.unsetFieldValue(path);
                  }}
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
