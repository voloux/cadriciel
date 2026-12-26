import { useMemo, useRef } from "react";

import { Icon } from "@voloux/ui";
import { useMvcController } from "@voloux/ui/core";
import { useColorScheme } from "@voloux/ui/surface";

import { studioThemeProfiles } from "../../../constants/studio_theme_profiles.js";
import { studioFocusCss } from "../constants/studio_focus_css.js";
import { studioInlineStyles } from "../constants/studio_inline_styles.js";
import { studioPresetShortLabels } from "../constants/studio_preset_short_labels.js";
import { studioPresets } from "../constants/studio_presets.js";
import { studioRampSteps } from "../constants/studio_ramp_steps.js";
import { studioSemanticTones } from "../constants/studio_semantic_tones.js";
import { studioTabs } from "../constants/studio_tabs.js";
import { VolouxConfigStudioController } from "../controllers/voloux_config_studio_controller.js";

import type { ChangeEvent, CSSProperties, ReactElement } from "react";

import type { FlatConfigControls } from "../../../types/flat_config_controls.js";
import type { BooleanControlKey } from "../types/boolean_control_key.js";
import type { NumberControlKey } from "../types/number_control_key.js";
import type { StringControlKey } from "../types/string_control_key.js";
import type { StudioTab } from "../types/studio_tab.js";
import type { VolouxConfigStudioProps } from "../types/voloux_config_studio_props.js";
import type { VolouxConfigStudioState } from "../types/voloux_config_studio_state.js";

export function VolouxConfigStudio(props: VolouxConfigStudioProps): ReactElement {
  const { controls, config, backdrop, onChangeBackdrop } = props;
  const resolvedScheme = useColorScheme();
  const [state, controller] = useMvcController<
    VolouxConfigStudioState,
    VolouxConfigStudioController
  >(
    () => new VolouxConfigStudioController(props),
    (instance) => {
      instance.syncProps(props);
    },
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tabRefs = useRef<Partial<Record<StudioTab, HTMLButtonElement | null>>>({});

  const needsJson = state.open && (state.activeTab === "json" || state.activeTab === "tokens");
  const needsCss = state.open && state.activeTab === "tokens";

  const formattedJson = useMemo(
    () => (needsJson ? JSON.stringify(config, undefined, 2) : ""),
    [config, needsJson],
  );

  const compiledTokens = useMemo(() => controller.compileTokens(config), [config, controller]);

  const compiledCss = useMemo(
    () => (needsCss ? controller.emitCss(compiledTokens) : ""),
    [compiledTokens, controller, needsCss],
  );

  const auditEntries = useMemo(
    () => controller.auditContrast(compiledTokens),
    [compiledTokens, controller],
  );

  const failedAuditCount = useMemo(
    () => auditEntries.filter((entry) => !entry.passed).length,
    [auditEntries],
  );

  const filteredAuditEntries = useMemo(
    () => controller.filterAuditEntries(auditEntries, state.auditFilter, resolvedScheme),
    [auditEntries, controller, resolvedScheme, state.auditFilter],
  );

  const activeSchemeTokens = useMemo(
    () => (resolvedScheme === "dark" ? compiledTokens.dark : compiledTokens.light),
    [compiledTokens, resolvedScheme],
  );

  const panelPositionStyle: CSSProperties = useMemo(
    () => ({
      position: "fixed",
      ...(state.dockCorner === "right" ? { right: 16 } : { left: 16 }),
      bottom: 16,
      zIndex: 9999,
      fontFamily: "var(--vx-font-sans, Inter, system-ui, sans-serif)",
      fontSize: 12,
      color: "var(--vx-fg)",
    }),
    [state.dockCorner],
  );

  const handleImportJsonFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    void controller.importJsonFile(file);
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
  };

  const renderRange = (
    label: string,
    key: NumberControlKey,
    min: number,
    max: number,
    step: number,
  ): ReactElement => {
    const value = controls[key];
    return (
      <label style={studioInlineStyles.row}>
        <span>
          {label}: <strong>{value ?? "auto"}</strong>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value ?? 0}
          onChange={(event) => {
            controller.patchControl(key, Number(event.target.value));
          }}
        />
      </label>
    );
  };

  const renderSelect = <K extends keyof FlatConfigControls>(
    label: string,
    key: K,
    options: ReadonlyArray<FlatConfigControls[K]>,
  ): ReactElement => (
    <label style={studioInlineStyles.row}>
      <span>{label}</span>
      <select
        style={studioInlineStyles.input}
        value={String(controls[key])}
        onChange={(event) => {
          const raw = event.target.value;
          const matched = options.find((opt) => String(opt) === raw);
          if (matched !== undefined) {
            controller.patchControl(key, matched);
          }
        }}
      >
        {options.map((opt) => (
          <option key={String(opt)} value={String(opt)}>
            {String(opt)}
          </option>
        ))}
      </select>
    </label>
  );

  const renderColor = (label: string, key: StringControlKey, optional = false): ReactElement => {
    const value = controls[key];
    const isEmpty = value.trim().length === 0;
    const isValidHex = /^#[\dA-Fa-f]{6}$/.test(value);

    return (
      <div style={studioInlineStyles.row}>
        <span>{label}</span>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {optional && isEmpty ? (
            <button
              type="button"
              aria-label={`Set custom ${label}`}
              onClick={() => {
                controller.patchControl(
                  key,
                  controller.getDerivedColorHex(key, compiledTokens, activeSchemeTokens),
                );
              }}
              style={{
                padding: "3px 6px",
                borderRadius: 6,
                border: "1px dashed var(--vx-border-strong)",
                backgroundColor: "var(--vx-neutral-2)",
                color: "var(--vx-fg-muted)",
                fontSize: 10,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Auto
            </button>
          ) : (
            <input
              type="color"
              aria-label={`${label} color picker`}
              value={
                isValidHex
                  ? value
                  : controller.getDerivedColorHex(key, compiledTokens, activeSchemeTokens)
              }
              onChange={(event) => {
                controller.patchControl(key, event.target.value);
              }}
              style={{
                width: 28,
                height: 24,
                border: "1px solid var(--vx-border-subtle)",
                borderRadius: 4,
                padding: 0,
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
            />
          )}
          <input
            type="text"
            aria-label={`${label} hex value`}
            placeholder={optional ? "Auto" : "#000000"}
            style={studioInlineStyles.input}
            value={value}
            onChange={(event) => {
              controller.patchControl(key, event.target.value);
            }}
          />
          {optional && !isEmpty ? (
            <button
              type="button"
              aria-label={`Clear ${label}`}
              onClick={() => {
                controller.patchControl(key, "");
              }}
              style={{
                ...studioInlineStyles.secondaryButton,
                padding: "3px 6px",
                fontSize: 10,
                whiteSpace: "nowrap",
              }}
            >
              Clear
            </button>
          ) : undefined}
        </div>
      </div>
    );
  };

  const renderBool = (label: string, key: BooleanControlKey): ReactElement => (
    <label style={studioInlineStyles.row}>
      <span>{label}</span>
      <input
        type="checkbox"
        checked={controls[key]}
        onChange={(event) => {
          controller.patchControl(key, event.target.checked);
        }}
      />
    </label>
  );

  const renderText = (label: string, key: StringControlKey): ReactElement => (
    <label style={studioInlineStyles.row}>
      <span>{label}</span>
      <input
        type="text"
        style={studioInlineStyles.input}
        value={controls[key]}
        onChange={(event) => {
          controller.patchControl(key, event.target.value);
        }}
      />
    </label>
  );

  if (!state.open) {
    return (
      <aside aria-label="Voloux Config Studio" data-vx-config-studio="" style={panelPositionStyle}>
        <style>{studioFocusCss}</style>
        <button
          type="button"
          onClick={() => {
            controller.openPanel();
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 14px",
            borderRadius: 999,
            border: "1px solid var(--vx-border-strong)",
            backgroundColor: "var(--vx-canvas)",
            color: "var(--vx-fg)",
            fontWeight: 600,
            fontSize: 12,
            letterSpacing: "-0.01em",
            boxShadow:
              resolvedScheme === "dark"
                ? "0 10px 28px rgba(0, 0, 0, 0.52), 0 1px 2px rgba(255, 255, 255, 0.06) inset"
                : "0 8px 24px rgba(15, 23, 42, 0.14), 0 1px 2px rgba(15, 23, 42, 0.06)",
            cursor: "pointer",
          }}
        >
          <Icon name="sliders" size="sm" />
          <span>Config Studio</span>
          <span
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 600,
              backgroundColor: "var(--vx-brand-3)",
              color: "var(--vx-brand-11)",
            }}
          >
            {controls.preset}
          </span>
          <span
            aria-label={resolvedScheme === "dark" ? "Dark scheme active" : "Light scheme active"}
            style={{ display: "inline-flex", alignItems: "center", color: "var(--vx-fg-muted)" }}
          >
            <Icon name={resolvedScheme === "dark" ? "moon-stars-fill" : "sun-fill"} size="xs" />
          </span>
          <span
            aria-label={
              failedAuditCount === 0
                ? "Contrast audit passing"
                : `${failedAuditCount} contrast failures`
            }
            title={
              failedAuditCount === 0
                ? `Contrast OK (${auditEntries.length} pairs)`
                : `${failedAuditCount} contrast failures`
            }
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: failedAuditCount === 0 ? "#10B981" : "#EF4444",
              boxShadow:
                failedAuditCount === 0
                  ? "0 0 0 2px rgba(16, 185, 129, 0.22)"
                  : "0 0 0 2px rgba(239, 68, 68, 0.24)",
              flexShrink: 0,
            }}
          />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Voloux Config Studio"
      data-vx-config-studio=""
      style={{
        ...panelPositionStyle,
        width: 444,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "84vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--vx-canvas)",
        color: "var(--vx-fg)",
        border: "1px solid var(--vx-border-strong)",
        borderRadius: 16,
        boxShadow:
          resolvedScheme === "dark"
            ? "0 24px 56px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(255, 255, 255, 0.05)"
            : "0 22px 50px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.08)",
        overflow: "hidden",
      }}
    >
      <style>{studioFocusCss}</style>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "11px 14px",
          borderBottom: "1px solid var(--vx-border-subtle)",
          backgroundColor: "var(--vx-neutral-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="sliders" size="sm" />
          <strong style={{ fontSize: 13, letterSpacing: "-0.01em" }}>Voloux Config Studio</strong>
          <span
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              fontSize: 10,
              fontWeight: 600,
              backgroundColor:
                failedAuditCount === 0 ? "var(--vx-success-3)" : "var(--vx-danger-3)",
              color: failedAuditCount === 0 ? "var(--vx-success-11)" : "var(--vx-danger-11)",
            }}
          >
            {failedAuditCount === 0
              ? `Contrast OK (${auditEntries.length})`
              : `${failedAuditCount} Contrast Fails`}
          </span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            aria-label={
              state.dockCorner === "right"
                ? "Dock panel to bottom-left"
                : "Dock panel to bottom-right"
            }
            onClick={() => {
              controller.toggleDockCorner();
            }}
            style={studioInlineStyles.secondaryButton}
          >
            {state.dockCorner === "right" ? "Dock L" : "Dock R"}
          </button>
          <button
            type="button"
            onClick={() => {
              controller.resetPreset();
            }}
            style={studioInlineStyles.secondaryButton}
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              controller.closePanel();
            }}
            style={studioInlineStyles.secondaryButton}
          >
            Close
          </button>
        </div>
      </div>

      {/* 1-click Reference Profiles + Presets Quick-Switcher + Light/Dark + Mesh strip */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "10px 14px",
          borderBottom: "1px solid var(--vx-border-subtle)",
          backgroundColor: "var(--vx-canvas)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--vx-fg-muted)",
            }}
          >
            Reference Profiles
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {studioThemeProfiles.map((profile) => {
              const isActive = state.activeProfileId === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    controller.selectThemeProfile(profile);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "3px 8px",
                    borderRadius: 999,
                    border: "1px solid",
                    borderColor: isActive ? "var(--vx-brand-9)" : "var(--vx-border-subtle)",
                    backgroundColor: isActive ? "var(--vx-brand-3)" : "var(--vx-neutral-2)",
                    color: isActive ? "var(--vx-brand-11)" : "var(--vx-fg)",
                    fontWeight: isActive ? 600 : 500,
                    cursor: "pointer",
                    fontSize: 10,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 999,
                      backgroundColor: profile.config.palette.brand,
                      border: "1px solid rgba(128, 128, 128, 0.35)",
                      flexShrink: 0,
                    }}
                  />
                  <span>{profile.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--vx-fg-muted)",
            }}
          >
            Presets
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {studioPresets.map((presetName) => {
              const isActive =
                controls.preset === presetName && state.activeProfileId === undefined;
              return (
                <button
                  key={presetName}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    controller.patchControl("preset", presetName);
                  }}
                  style={{
                    padding: "3px 7px",
                    borderRadius: 6,
                    border: "1px solid",
                    borderColor: isActive ? "var(--vx-brand-9)" : "var(--vx-border-subtle)",
                    backgroundColor: isActive ? "var(--vx-brand-9)" : "var(--vx-neutral-2)",
                    color: isActive ? "var(--vx-brand-on-solid)" : "var(--vx-fg)",
                    fontWeight: isActive ? 600 : 400,
                    cursor: "pointer",
                    fontSize: 10,
                  }}
                >
                  {studioPresetShortLabels[presetName]}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button
            type="button"
            aria-pressed={resolvedScheme === "dark"}
            onClick={() => {
              controller.patchControl("colorScheme", resolvedScheme === "dark" ? "light" : "dark");
            }}
            style={{
              ...studioInlineStyles.secondaryButton,
              flex: 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontWeight: 600,
              backgroundColor:
                resolvedScheme === "dark" ? "var(--vx-brand-3)" : "var(--vx-neutral-2)",
              color: resolvedScheme === "dark" ? "var(--vx-brand-11)" : "var(--vx-fg)",
            }}
          >
            <Icon name={resolvedScheme === "dark" ? "moon-stars-fill" : "sun-fill"} size="xs" />
            <span>
              {resolvedScheme === "dark"
                ? "Scheme: Dark (Switch Light)"
                : "Scheme: Light (Switch Dark)"}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={backdrop === "ambient-mesh"}
            onClick={() => {
              onChangeBackdrop(backdrop === "ambient-mesh" ? "auto" : "ambient-mesh");
            }}
            style={{
              ...studioInlineStyles.secondaryButton,
              fontWeight: 600,
              backgroundColor:
                backdrop === "ambient-mesh" ? "var(--vx-brand-3)" : "var(--vx-neutral-2)",
              color: backdrop === "ambient-mesh" ? "var(--vx-brand-11)" : "var(--vx-fg)",
            }}
          >
            {backdrop === "ambient-mesh" ? "Mesh: On" : `Mesh: ${backdrop}`}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Configuration sections"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 4,
          padding: "8px 10px",
          borderBottom: "1px solid var(--vx-border-subtle)",
          backgroundColor: "var(--vx-neutral-2)",
        }}
      >
        {studioTabs.map((tab, index) => {
          const isSelected = state.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              id={`studio-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`studio-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                controller.setActiveTab(tab.id);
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
                const nextTabId = controller.resolveNextTabForKey(index, event.key);
                if (nextTabId !== undefined) {
                  tabRefs.current[nextTabId]?.focus();
                }
              }}
              style={{
                padding: "4px 8px",
                borderRadius: 6,
                border: "1px solid",
                borderColor: isSelected ? "var(--vx-brand-9)" : "var(--vx-border-subtle)",
                backgroundColor: isSelected ? "var(--vx-brand-3)" : "var(--vx-canvas)",
                color: isSelected ? "var(--vx-brand-11)" : "var(--vx-fg-muted)",
                fontWeight: isSelected ? 600 : 400,
                cursor: "pointer",
                fontSize: 11,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        aria-label="Import Voloux JSON configuration file"
        onChange={handleImportJsonFile}
        style={{ display: "none" }}
      />

      <div
        role="tabpanel"
        id={`studio-panel-${state.activeTab}`}
        aria-labelledby={`studio-tab-${state.activeTab}`}
        style={{ padding: 14, overflowY: "auto", flex: 1 }}
      >
        {state.activeTab === "core" ? (
          <div>
            {renderSelect("Preset", "preset", studioPresets)}
            <label style={studioInlineStyles.row}>
              <span>Stage Backdrop</span>
              <select
                style={studioInlineStyles.input}
                value={backdrop}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === "auto" || val === "canvas" || val === "ambient-mesh") {
                    onChangeBackdrop(val);
                  }
                }}
              >
                <option value="auto">auto (mesh for glass)</option>
                <option value="canvas">canvas</option>
                <option value="ambient-mesh">ambient-mesh (for glass)</option>
              </select>
            </label>
            {renderColor("Brand Color", "brandColor")}
            {renderColor("Neutral Color", "neutralColor")}
            {renderSelect("Color Scheme", "colorScheme", ["system", "light", "dark"])}
            {renderSelect("Contrast Mode", "contrastMode", ["standard", "high", "apca-strict"])}
            {renderSelect("Dark Model", "darkModel", [
              "tonal-lift",
              "hairline",
              "shadow",
              "glass-luminance",
            ])}
            {renderRange("Chroma Scale", "chromaScale", 0, 1.5, 0.05)}
            {renderColor("Secondary", "secondaryColor", true)}
            {renderColor("Accent", "accentColor", true)}
            {renderColor("Success", "successColor", true)}
            {renderColor("Warning", "warningColor", true)}
            {renderColor("Danger", "dangerColor", true)}
            {renderColor("Info", "infoColor", true)}
            {renderColor("Canvas Light", "canvasLight", true)}
            {renderColor("Canvas Dark", "canvasDark", true)}
            {renderColor("Brand Light", "brandLight", true)}
            {renderColor("Brand Dark", "brandDark", true)}
            {renderColor("Surface Light", "surfaceLight", true)}
            {renderColor("Surface Dark", "surfaceDark", true)}
            {renderColor("Surface Recessed Light", "surfaceRecessedLight", true)}
            {renderColor("Surface Recessed Dark", "surfaceRecessedDark", true)}
            {renderColor("Foreground Light", "foregroundLight", true)}
            {renderColor("Foreground Dark", "foregroundDark", true)}
            {renderColor("Foreground Muted Light", "foregroundMutedLight", true)}
            {renderColor("Foreground Muted Dark", "foregroundMutedDark", true)}
            {renderColor("Border Light", "borderLight", true)}
            {renderColor("Border Dark", "borderDark", true)}
            {renderColor("Border Strong Light", "borderStrongLight", true)}
            {renderColor("Border Strong Dark", "borderStrongDark", true)}
            {renderColor("Focus Ring Light", "focusRingColorLight", true)}
            {renderColor("Focus Ring Dark", "focusRingColorDark", true)}
            {renderColor("Overlay Scrim Light", "scrimLight", true)}
            {renderColor("Overlay Scrim Dark", "scrimDark", true)}
            {renderBool("Preserve Brand Seed", "preserveBrandSeed")}
            {renderBool("Wide Gamut (P3)", "wideGamut")}
            {renderBool("Hue-Tinted Neutrals", "hueTintedNeutrals")}
            {renderBool("Respect System Contrast", "respectSystemContrast")}
          </div>
        ) : undefined}

        {state.activeTab === "surface" ? (
          <div>
            {renderSelect("Material", "material", [
              "matte",
              "frosted",
              "liquid-glass",
              "metallic",
              "paper",
              "clay",
              "crt-matte",
            ])}
            {renderRange("Translucency Opacity", "translucencyOpacity", 0, 1, 0.02)}
            {renderRange("Translucency Blur", "translucencyBlur", 0, 80, 1)}
            {renderRange("Translucency Saturation", "translucencySaturation", 0.5, 2.5, 0.05)}
            {renderRange("Tint Strength", "translucencyTintStrength", 0, 1, 0.02)}
            {renderRange("Specular Intensity", "specularIntensity", 0, 1, 0.02)}
            {renderRange("Fresnel Edge", "fresnelEdge", 0, 2, 0.02)}
            {renderSelect("Light Angle Mode", "lightAngleMode", ["pointer-reactive", "fixed"])}
            {renderRange("Fixed Light Angle (deg)", "lightAngleDeg", 0, 360, 5)}
            {renderRange("Border Width", "borderWidth", 0, 6, 0.5)}
            {renderSelect("Border Style", "borderStyle", [
              "solid",
              "hairline",
              "inner-glow",
              "gradient-rim",
              "top-highlight",
              "neon-edge",
              "bevel",
            ])}
            {renderRange("Border Opacity", "borderOpacity", 0, 1, 0.02)}
            {renderSelect("Border Color Mode", "borderColorMode", [
              "subtle",
              "strong",
              "foreground",
              "tone",
            ])}
            {renderSelect("Elevation Model", "elevationModel", [
              "none",
              "layered-shadow",
              "hover-lift",
              "ambient-glow",
              "neumorphic-dual",
              "hard-offset",
              "clay-puff",
              "bevel-tactile",
              "neon-glow",
              "bottom-lip",
            ])}
            {renderRange("Elevation Intensity", "elevationIntensity", 0, 1.5, 0.02)}
            {renderRange("Elevation Offset Scale", "elevationOffsetScale", 0, 2, 0.05)}
            {renderSelect("Elevation Shadow Tint", "elevationShadowTint", [
              "neutral",
              "tone",
              "foreground",
              "brand",
            ])}
            {renderRange("Noise Opacity", "noiseOpacity", 0, 0.15, 0.005)}
            {renderRange("Grain Scale", "grainScale", 0.25, 3, 0.05)}
          </div>
        ) : undefined}

        {state.activeTab === "type-geo" ? (
          <div>
            {renderText("Sans Font", "sansFontFamily")}
            {renderText("Display Font", "displayFontFamily")}
            {renderText("Serif Font", "serifFontFamily")}
            {renderText("Mono Font", "monoFontFamily")}
            {renderSelect("Body Font Role", "bodyFontRole", ["sans", "display", "serif", "mono"])}
            {renderSelect("Heading Font Role", "headingFontRole", [
              "sans",
              "display",
              "serif",
              "mono",
            ])}
            {renderSelect("UI Font Role", "uiFontRole", ["sans", "display", "serif", "mono"])}
            {renderSelect("Quote Font Role", "quoteFontRole", ["sans", "display", "serif", "mono"])}
            {renderRange("Base Size (px)", "baseSize", 10, 32, 1)}
            {renderRange("Scale Ratio", "scaleRatio", 1.05, 1.5, 0.025)}
            {renderRange("Weight Regular", "weightRegular", 100, 900, 50)}
            {renderRange("Weight Medium", "weightMedium", 100, 900, 50)}
            {renderRange("Weight Semibold", "weightSemibold", 100, 900, 50)}
            {renderRange("Weight Bold", "weightBold", 100, 900, 50)}
            {renderRange("Line Height Scale", "lineHeightScale", 1, 2, 0.05)}
            {renderRange("Letter Spacing Offset", "letterSpacingOffset", -0.05, 0.1, 0.005)}
            {renderRange("Heading Letter Spacing", "headingLetterSpacing", -0.1, 0.2, 0.005)}
            {renderSelect("Heading Transform", "headingTransform", ["none", "uppercase"])}
            {renderSelect("UI Transform", "uiTransform", ["none", "uppercase"])}
            {renderSelect("Overline Transform", "overlineTransform", ["none", "uppercase"])}
            {renderBool("Tabular Numerals", "tabularNumerals")}
            {renderBool("Optical Sizing", "opticalSizing")}
            {renderRange("Max Font Scale", "maxFontScale", 1, 3, 0.1)}
            {renderBool("Prevent Weight Shift", "preventWeightShift")}
            {renderSelect("Heading Text Wrap", "textWrapHeadings", ["balance", "wrap"])}
            {renderSelect("Body Text Wrap", "textWrapBody", ["pretty", "wrap"])}
            {renderRange("Spacing Unit (px)", "spacingUnit", 2, 16, 1)}
            {renderRange("Radius Base (px)", "radiusBase", 0, 40, 1)}
            {renderRange("Radius Multiplier", "radiusMultiplier", 0, 3, 0.05)}
            {renderSelect("Density", "density", ["compact", "comfortable", "spacious"])}
            {renderBool("Concentric Radius", "concentricRadius")}
            {renderRange("Concentric Radius Floor", "concentricRadiusFloor", 0, 16, 1)}
            {renderBool("Optical Icon Padding", "opticalIconPadding")}
            {renderRange("Touch Target Min", "touchTargetMin", 32, 64, 2)}
            {renderRange("Control Height Ratio", "controlHeightRatio", 0.5, 2, 0.05)}
            {renderRange("Border Radius Cap", "borderRadiusCap", 0, 120, 2)}
          </div>
        ) : undefined}

        {state.activeTab === "motion" ? (
          <div>
            {renderSelect("Motion Profile", "motionProfile", [
              "snappy",
              "fluid",
              "playful",
              "calm",
              "instant",
            ])}
            {renderRange("Duration Scale", "durationScale", 0, 2.5, 0.1)}
            {renderRange("Micro Stiffness", "springMicroStiffness", 100, 900, 10)}
            {renderRange("Micro Damping", "springMicroDamping", 5, 80, 1)}
            {renderRange("Micro Mass", "springMicroMass", 0.2, 3, 0.1)}
            {renderRange("Standard Stiffness", "springStandardStiffness", 100, 900, 10)}
            {renderRange("Standard Damping", "springStandardDamping", 5, 80, 1)}
            {renderRange("Standard Mass", "springStandardMass", 0.2, 3, 0.1)}
            {renderRange("Expressive Stiffness", "springExpressiveStiffness", 100, 900, 10)}
            {renderRange("Expressive Damping", "springExpressiveDamping", 5, 80, 1)}
            {renderRange("Expressive Mass", "springExpressiveMass", 0.2, 3, 0.1)}
            {renderText("Easing Enter (x1,y1,x2,y2)", "easingEnter")}
            {renderText("Easing Exit (x1,y1,x2,y2)", "easingExit")}
            {renderText("Easing Standard (x1,y1,x2,y2)", "easingStandard")}
            {renderSelect("Reduced Motion", "reducedMotion", ["system", "fade", "instant"])}
            {renderBool("Layout Transitions", "layoutTransitions")}
            {renderBool("Atomic Theme Switch", "atomicThemeSwitch")}
            {renderBool("Pause Offscreen Animations", "pauseOffscreenAnimations")}
            {renderRange("Press Scale", "pressScale", 0.85, 1, 0.01)}
            {renderRange("Press Opacity", "pressOpacity", 0.5, 1, 0.02)}
            {renderSelect("Press Effect", "pressEffect", [
              "ripple",
              "tint",
              "specular-shift",
              "indent",
              "none",
            ])}
            {renderRange("Hover Lift", "hoverLift", 0, 8, 0.5)}
            {renderRange("Hover Glow", "hoverGlow", 0, 1, 0.05)}
            {renderRange("Hover Magnetism", "hoverMagnetism", 0, 1, 0.05)}
            {renderRange("Focus Ring Width", "focusRingWidth", 1, 6, 0.5)}
            {renderRange("Focus Ring Offset", "focusRingOffset", -8, 12, 0.5)}
            {renderSelect("Focus Ring Style", "focusRingStyle", ["solid", "glow", "double"])}
            {renderSelect("Focus Visibility", "focusRingVisibility", ["keyboard-only", "always"])}
            {renderRange("Disabled Opacity", "disabledOpacity", 0.2, 1, 0.05)}
            {renderSelect("Haptics Intensity", "hapticsIntensity", [
              "none",
              "subtle",
              "standard",
              "crisp",
            ])}
            {renderSelect("Audio Profile", "audioProfile", ["none", "subtle", "tactile"])}
            {renderRange("Press Drag Slop (px)", "pressDragSlopPx", 0, 24, 1)}
            {renderRange(
              "Ignore Mouse After Touch (ms)",
              "pressTouchSyntheticMouseDelayMs",
              0,
              1000,
              20,
            )}
            {renderBool("Open Menus On Pointer Down", "menuOpenOnPointerDown")}
            {renderSelect("Overlay Outside Press", "overlayOutsidePressMode", [
              "pass-through",
              "consume",
            ])}
            {renderBool("Keyboard Shortcuts", "shortcutsEnabled")}
            {renderRange("Shortcut Chord Timeout (ms)", "shortcutsChordTimeoutMs", 200, 3000, 50)}
            {renderBool("Diagnostics", "diagnostics")}

            <div
              style={{
                fontWeight: 600,
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: "var(--vx-fg-muted)",
                marginTop: 12,
                marginBottom: 6,
                paddingTop: 8,
                borderTop: "1px solid var(--vx-border-subtle)",
              }}
            >
              Gestures
            </div>
            {renderBool("Gestures Enabled", "gesturesEnabled")}
            {renderRange("Swipe Threshold (px)", "gesturesSwipeThresholdPx", 16, 240, 4)}
            {renderRange("Swipe Velocity (px/s)", "gesturesSwipeVelocityPxPerSec", 100, 2000, 20)}
            {renderRange("Long Press Delay (ms)", "gesturesLongPressDelayMs", 200, 1500, 20)}
            {renderRange("Double-Tap Window (ms)", "gesturesDoubleTapWindowMs", 150, 600, 10)}
            {renderBool("Pinch Zoom", "gesturesPinchZoom")}
            {renderBool("Rubber Band", "gesturesRubberBand")}
            {renderBool("Pull To Refresh", "gesturesPullToRefresh")}

            <div
              style={{
                fontWeight: 600,
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: "var(--vx-fg-muted)",
                marginTop: 12,
                marginBottom: 6,
                paddingTop: 8,
                borderTop: "1px solid var(--vx-border-subtle)",
              }}
            >
              Drag & Drop
            </div>
            {renderBool("Drag & Drop Enabled", "dragAndDropEnabled")}
            {renderRange("Activation Distance (px)", "dragAndDropActivationDistancePx", 0, 32, 1)}
            {renderBool("Touch Long-Press To Drag", "dragAndDropTouchLongPressToDrag")}
            {renderSelect("Drop Preview Style", "dragAndDropDropPreviewStyle", [
              "line",
              "ghost",
              "slot",
            ])}
            {renderRange("Auto-Scroll Edge (px)", "dragAndDropAutoScrollEdgePx", 0, 160, 4)}

            <div
              style={{
                fontWeight: 600,
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: "var(--vx-fg-muted)",
                marginTop: 12,
                marginBottom: 6,
                paddingTop: 8,
                borderTop: "1px solid var(--vx-border-subtle)",
              }}
            >
              Resizing
            </div>
            {renderBool("Resizing Enabled", "resizingEnabled")}
            {renderRange("Handle Hit Width (px)", "resizingHandleHitWidthPx", 4, 24, 1)}
            {renderRange("Snap To Grid (px)", "resizingSnapToGridPx", 0, 64, 2)}
            {renderBool("Double-Click Reset", "resizingDoubleClickReset")}
            {renderBool("Show Dimension HUD", "resizingShowDimensionHud")}

            <div
              style={{
                fontWeight: 600,
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: "var(--vx-fg-muted)",
                marginTop: 12,
                marginBottom: 6,
                paddingTop: 8,
                borderTop: "1px solid var(--vx-border-subtle)",
              }}
            >
              Scrubbing
            </div>
            {renderBool("Scrubbing Enabled", "scrubbingEnabled")}
            {renderRange("Sensitivity", "scrubbingSensitivity", 0.25, 4, 0.05)}
            {renderRange("Fine Multiplier (Alt)", "scrubbingFineMultiplier", 0.01, 1, 0.01)}
            {renderRange("Coarse Multiplier (Shift)", "scrubbingCoarseMultiplier", 1, 100, 1)}
            {renderRange("Hold-Repeat Delay (ms)", "scrubbingHoldRepeatDelayMs", 150, 1000, 10)}
            {renderRange("Hold-Repeat Interval (ms)", "scrubbingHoldRepeatIntervalMs", 25, 300, 5)}
          </div>
        ) : undefined}

        {state.activeTab === "layout" ? (
          <div>
            {renderRange("Breakpoint SM", "breakpointSm", 320, 1200, 16)}
            {renderRange("Breakpoint MD", "breakpointMd", 480, 1400, 16)}
            {renderRange("Breakpoint LG", "breakpointLg", 768, 1800, 16)}
            {renderRange("Breakpoint XL", "breakpointXl", 1024, 2200, 16)}
            {renderRange("Breakpoint XXL", "breakpointXxl", 1280, 2800, 16)}
            {renderSelect("Direction", "direction", ["ltr", "rtl", "auto"])}
            {renderSelect("Safe Area", "safeArea", ["auto", "none"])}
            {renderRange("Z-Index Sticky", "zIndexSticky", 10, 500, 10)}
            {renderRange("Z-Index Dropdown", "zIndexDropdown", 50, 1000, 10)}
            {renderRange("Z-Index Overlay", "zIndexOverlay", 100, 1500, 10)}
            {renderRange("Z-Index Modal", "zIndexModal", 200, 2000, 10)}
            {renderRange("Z-Index Popover", "zIndexPopover", 300, 2500, 10)}
            {renderRange("Z-Index Toast", "zIndexToast", 400, 3000, 10)}
            {renderRange("Z-Index Tooltip", "zIndexTooltip", 500, 3500, 10)}
            {renderSelect("Scrollbar", "scrollbar", ["native", "overlay-thin", "hidden"])}
            {renderSelect("Adaptive Presentation", "adaptivePresentation", [
              "auto",
              "web-style",
              "native-style",
            ])}
            {renderText("CSS Layer", "cssLayer")}
            {renderBool("Top Layer", "topLayer")}
            {renderSelect("Anchor Positioning", "anchorPositioning", ["hybrid", "js-only"])}
            {renderBool("Container Queries", "containerQueries")}
            {renderRange("Icon Stroke Width", "iconStrokeWidth", 1, 3, 0.25)}
            {renderSelect("Icon Line Cap", "iconLineCap", ["round", "square"])}
            {renderBool("Icon Optical Weight", "iconOpticalWeightMatch")}
            {renderRange("Icon Default Size", "iconDefaultSize", 12, 32, 2)}
            {renderBool("Mirror Directional Icons", "iconAutoMirrorDirectional")}
            {renderSelect("Default Button Emphasis", "defaultButtonEmphasis", [
              "solid",
              "soft",
              "outline",
              "ghost",
              "glass",
            ])}
            {renderSelect("Default Button Shape", "defaultButtonShape", [
              "rounded",
              "pill",
              "sharp",
            ])}
            {renderSelect("Default Button Weight", "defaultButtonFontWeight", [
              "regular",
              "medium",
              "semibold",
              "bold",
            ])}
            {renderSelect("Default Button Transform", "defaultButtonTextTransform", [
              "none",
              "uppercase",
            ])}
            {renderSelect("Default Input Emphasis", "defaultInputEmphasis", [
              "solid",
              "soft",
              "outline",
              "ghost",
              "glass",
            ])}
            {renderSelect("Default Input Shape", "defaultInputShape", ["rounded", "pill", "sharp"])}
            {renderBool("Default Input Borderless", "defaultInputBorderless")}
            {renderSelect("Default Input Fill", "defaultInputFill", ["recessed", "surface"])}
            {renderSelect("Default Card Emphasis", "defaultCardEmphasis", [
              "soft",
              "outline",
              "glass",
            ])}
            {renderSelect("Default Card Tier", "defaultCardTier", ["base", "raised", "recessed"])}
            {renderSelect("Default Card Radius", "defaultCardRadius", [
              "none",
              "xs",
              "sm",
              "md",
              "lg",
              "xl",
            ])}
            {renderSelect("Default Badge Emphasis", "defaultBadgeEmphasis", [
              "solid",
              "soft",
              "outline",
            ])}
            {renderSelect("Default Badge Shape", "defaultBadgeShape", ["pill", "rounded", "sharp"])}
            {renderSelect("Default Badge Transform", "defaultBadgeTextTransform", [
              "none",
              "uppercase",
            ])}
            {renderSelect("Default Tabs Variant", "defaultTabsVariant", [
              "underline",
              "pill",
              "segmented",
              "glass",
            ])}
            {renderSelect("Default Avatar Shape", "defaultAvatarShape", [
              "circle",
              "rounded",
              "square",
            ])}
            {renderBool("Sheet Backdrop Blur", "defaultSheetBackdropBlur")}
            {renderSelect("Default Toast Position", "defaultToastPosition", [
              "top-start",
              "top-center",
              "top-end",
              "bottom-start",
              "bottom-center",
              "bottom-end",
            ])}
            {renderSelect("Default Switch Shape", "defaultSwitchShape", [
              "pill",
              "rounded",
              "sharp",
            ])}
            {renderSelect("Default Chip Shape", "defaultChipShape", ["pill", "rounded", "sharp"])}
            {renderSelect("Default Link Tone", "defaultLinkTone", [
              "neutral",
              "brand",
              "secondary",
              "accent",
              "success",
              "warning",
              "danger",
              "info",
            ])}
            {renderSelect("Default Link Underline", "defaultLinkUnderline", [
              "always",
              "hover",
              "none",
            ])}
            {renderSelect("First Day Of Week", "defaultFirstDayOfWeek", [0, 1, 2, 3, 4, 5, 6])}
            {renderText("Button Radius", "tokenButtonRadius")}
            {renderText("Input Radius", "tokenInputRadius")}
            {renderText("Card Radius", "tokenCardRadius")}
            {renderText("Modal Radius", "tokenModalRadius")}
            {renderText("Popover Radius", "tokenPopoverRadius")}
            {renderText("Toast Radius", "tokenToastRadius")}
            {renderBool("Stack Toasts", "defaultToastStacked")}
            {renderText("Toast Hotkey", "defaultToastHotkey")}
            {renderBool("Segmented Date Input", "defaultDateSegmented")}
            {renderText("Calendar System", "defaultDateCalendar")}
            {renderText("Time Zone", "defaultDateTimeZone")}
            {renderRange("Tooltip Warmup (ms)", "defaultTooltipWarmupDelayMs", 0, 2000, 50)}
            {renderRange("Tooltip Cooldown (ms)", "defaultTooltipCooldownMs", 0, 2000, 50)}
            {renderBool("Native Progressive Select", "defaultSelectNativeProgressive")}
            {renderSelect("Form Validation Mode", "defaultFormFieldValidationMode", [
              "onBlur",
              "onChange",
              "onSubmit",
              "eager",
            ])}
            {renderText("Button Background", "tokenButtonBg")}
            {renderText("Input Background", "tokenInputBg")}
            {renderText("Card Background", "tokenCardBg")}
          </div>
        ) : undefined}

        {state.activeTab === "tokens" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 600 }}>Semantic Tonal Ramps ({resolvedScheme} scheme)</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {studioSemanticTones.map((tone) => {
                const ramp = activeSchemeTokens.ramps[tone];
                return (
                  <div
                    key={tone}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "68px 1fr",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "var(--vx-fg-muted)",
                        textTransform: "capitalize",
                      }}
                    >
                      {tone}
                    </span>
                    <div
                      style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 2 }}
                    >
                      {studioRampSteps.map((stepKey, idx) => (
                        <div
                          key={stepKey}
                          title={`${tone}-${idx + 1}: ${ramp[stepKey]}`}
                          style={{
                            height: 18,
                            borderRadius: 3,
                            backgroundColor: ramp[stepKey],
                            border: "1px solid var(--vx-border-subtle)",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => {
                  controller.copyCss(compiledCss);
                }}
                style={{
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--vx-brand-9)",
                  backgroundColor: "var(--vx-brand-9)",
                  color: "var(--vx-brand-on-solid)",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: 11,
                }}
              >
                {state.copiedCss ? "Copied CSS" : "Copy CSS"}
              </button>
              <button
                type="button"
                onClick={() => {
                  controller.downloadJson(formattedJson);
                }}
                style={studioInlineStyles.secondaryButton}
              >
                Download JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                style={studioInlineStyles.secondaryButton}
              >
                Import JSON
              </button>
            </div>

            {state.jsonError === undefined ? undefined : (
              <div
                role="alert"
                style={{
                  padding: 8,
                  borderRadius: 6,
                  backgroundColor: "var(--vx-danger-3)",
                  color: "var(--vx-danger-11)",
                  border: "1px solid var(--vx-border-subtle)",
                }}
              >
                {state.jsonError}
              </div>
            )}

            <textarea
              aria-label="Compiled Voloux CSS custom properties"
              readOnly
              rows={11}
              value={compiledCss}
              style={{
                width: "100%",
                fontFamily: "var(--vx-font-mono, ui-monospace, SFMono-Regular, monospace)",
                fontSize: 10,
                padding: 8,
                borderRadius: 6,
                border: "1px solid var(--vx-border-strong)",
                backgroundColor: "var(--vx-neutral-2)",
                color: "var(--vx-fg)",
                boxSizing: "border-box",
              }}
            />
          </div>
        ) : undefined}

        {state.activeTab === "json" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <button
                type="button"
                onClick={() => {
                  controller.applyCurrentJson(formattedJson);
                }}
                style={{
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--vx-brand-9)",
                  backgroundColor: "var(--vx-brand-9)",
                  color: "var(--vx-brand-on-solid)",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: 11,
                }}
              >
                Apply JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  controller.copyJson(formattedJson);
                }}
                style={studioInlineStyles.secondaryButton}
              >
                {state.copiedJson ? "Copied" : "Copy JSON"}
              </button>
              <button
                type="button"
                onClick={() => {
                  controller.downloadJson(formattedJson);
                }}
                style={studioInlineStyles.secondaryButton}
              >
                Download JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                style={studioInlineStyles.secondaryButton}
              >
                Import JSON
              </button>
            </div>
            {state.jsonError === undefined ? undefined : (
              <div
                role="alert"
                style={{
                  padding: 8,
                  borderRadius: 6,
                  backgroundColor: "var(--vx-danger-3)",
                  color: "var(--vx-danger-11)",
                  border: "1px solid var(--vx-border-subtle)",
                }}
              >
                {state.jsonError}
              </div>
            )}
            <textarea
              aria-label="Voloux JSON configuration"
              rows={12}
              value={state.jsonDirty ? state.jsonDraft : formattedJson}
              onChange={(event) => {
                controller.setJsonDraft(event.target.value);
              }}
              style={{
                width: "100%",
                fontFamily: "var(--vx-font-mono, ui-monospace, SFMono-Regular, monospace)",
                fontSize: 11,
                padding: 8,
                borderRadius: 6,
                border: "1px solid var(--vx-border-strong)",
                backgroundColor: "var(--vx-neutral-2)",
                color: "var(--vx-fg)",
                boxSizing: "border-box",
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 6,
                marginTop: 4,
              }}
            >
              <div style={{ fontWeight: 600 }}>
                Live Contrast Audit ({auditEntries.length - failedAuditCount}/{auditEntries.length}{" "}
                passed)
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "active", label: "Active scheme" },
                    { id: "failed", label: "Failed only" },
                  ] as const
                ).map((option) => {
                  const isActiveFilter = state.auditFilter === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isActiveFilter}
                      onClick={() => {
                        controller.setAuditFilter(option.id);
                      }}
                      style={{
                        padding: "2px 6px",
                        borderRadius: 5,
                        border: "1px solid",
                        borderColor: isActiveFilter
                          ? "var(--vx-brand-9)"
                          : "var(--vx-border-subtle)",
                        backgroundColor: isActiveFilter ? "var(--vx-brand-3)" : "var(--vx-canvas)",
                        color: isActiveFilter ? "var(--vx-brand-11)" : "var(--vx-fg-muted)",
                        fontSize: 10,
                        fontWeight: isActiveFilter ? 600 : 400,
                        cursor: "pointer",
                      }}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div
              style={{
                maxHeight: 180,
                overflowY: "auto",
                border: "1px solid var(--vx-border-subtle)",
                borderRadius: 6,
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 11,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "var(--vx-neutral-2)", textAlign: "left" }}>
                    <th scope="col" style={{ padding: 4 }}>
                      Scheme
                    </th>
                    <th scope="col" style={{ padding: 4 }}>
                      Pair
                    </th>
                    <th scope="col" style={{ padding: 4 }}>
                      Swatches
                    </th>
                    <th scope="col" style={{ padding: 4 }}>
                      WCAG
                    </th>
                    <th scope="col" style={{ padding: 4 }}>
                      APCA
                    </th>
                    <th scope="col" style={{ padding: 4 }}>
                      Pass
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAuditEntries.map((entry) => (
                    <tr
                      key={`${entry.scheme}-${entry.pair}`}
                      style={{ borderTop: "1px solid var(--vx-border-subtle)" }}
                    >
                      <td style={{ padding: 4 }}>{entry.scheme}</td>
                      <td style={{ padding: 4 }}>{entry.pair}</td>
                      <td
                        style={{ padding: 4 }}
                        aria-label={`Foreground ${entry.foreground} on background ${entry.background}`}
                      >
                        <span
                          style={{ display: "inline-flex", alignItems: "center", gap: 3 }}
                          title={`FG ${entry.foreground} on BG ${entry.background}`}
                        >
                          <span
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: 3,
                              backgroundColor: entry.foreground,
                              border: "1px solid var(--vx-border-strong)",
                              display: "inline-block",
                            }}
                          />
                          <span
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: 3,
                              backgroundColor: entry.background,
                              border: "1px solid var(--vx-border-strong)",
                              display: "inline-block",
                            }}
                          />
                        </span>
                      </td>
                      <td style={{ padding: 4 }}>{entry.wcagRatio.toFixed(2)}</td>
                      <td style={{ padding: 4 }}>{entry.apcaLc.toFixed(1)}</td>
                      <td
                        style={{
                          padding: 4,
                          color: entry.passed ? "var(--vx-success-11)" : "var(--vx-danger-11)",
                          fontWeight: 600,
                        }}
                      >
                        {entry.passed ? "Pass" : "Fail"}
                      </td>
                    </tr>
                  ))}
                  {filteredAuditEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{ padding: 10, textAlign: "center", color: "var(--vx-fg-muted)" }}
                      >
                        No contrast entries match this filter.
                      </td>
                    </tr>
                  ) : undefined}
                </tbody>
              </table>
            </div>
          </div>
        ) : undefined}
      </div>
    </aside>
  );
}
