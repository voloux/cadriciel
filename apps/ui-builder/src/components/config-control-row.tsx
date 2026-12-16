"use client";

import { useState } from "react";

import { isValidColorInput } from "@voloux/ui/config";

import { formatCubicBezier } from "../utils/format-cubic-bezier";
import { getConfigPathValue } from "../utils/get-config-path-value";
import { parseCubicBezier } from "../utils/parse-cubic-bezier";

import type { ReactElement } from "react";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ConfigControlRowProps } from "../types/config-control-row-props";

function deriveFallbackColorHex(path: string, tokens: CompiledTokenSet): string {
  const light = tokens.light;
  const dark = tokens.dark;
  switch (path) {
    case "palette.brand": {
      return light.ramps.brand.step9;
    }
    case "palette.neutral": {
      return light.ramps.neutral.step9;
    }
    case "color.semantic.secondary": {
      return light.ramps.secondary.step9;
    }
    case "color.semantic.accent": {
      return light.ramps.accent.step9;
    }
    case "color.semantic.success": {
      return light.ramps.success.step9;
    }
    case "color.semantic.warning": {
      return light.ramps.warning.step9;
    }
    case "color.semantic.danger": {
      return light.ramps.danger.step9;
    }
    case "color.semantic.info": {
      return light.ramps.info.step9;
    }
    case "color.canvas.light": {
      return light.canvas;
    }
    case "color.canvas.dark": {
      return dark.canvas;
    }
    case "color.brand.light": {
      return light.ramps.brand.step9;
    }
    case "color.brand.dark": {
      return dark.ramps.brand.step9;
    }
    case "color.surface.light": {
      return light.surface;
    }
    case "color.surface.dark": {
      return dark.surface;
    }
    case "color.surfaceRecessed.light": {
      return light.surfaceRecessed;
    }
    case "color.surfaceRecessed.dark": {
      return dark.surfaceRecessed;
    }
    case "color.foreground.light": {
      return light.foreground;
    }
    case "color.foreground.dark": {
      return dark.foreground;
    }
    case "color.foregroundMuted.light": {
      return light.foregroundMuted;
    }
    case "color.foregroundMuted.dark": {
      return dark.foregroundMuted;
    }
    case "color.border.light": {
      return light.borderSubtle;
    }
    case "color.border.dark": {
      return dark.borderSubtle;
    }
    default: {
      return light.ramps.brand.step9;
    }
  }
}

function isHexSix(value: string): boolean {
  return /^#[\dA-Fa-f]{6}$/.test(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isBezierTuple(value: unknown): value is readonly [number, number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((entry) => typeof entry === "number" && Number.isFinite(entry))
  );
}

export function ConfigControlRow({
  definition,
  config,
  resolvedConfig,
  compiledTokens,
  onSetValue,
  onUnsetValue,
}: ConfigControlRowProps): ReactElement {
  const inputId = `cfg-${definition.path.replaceAll(".", "-")}`;
  const sourceValue = getConfigPathValue(config, definition.path);
  const isOverridden = definition.optional === true && sourceValue !== undefined;

  const effectiveValue =
    definition.path === "geometry.radiusBase"
      ? config.geometry.radiusBase
      : getConfigPathValue(resolvedConfig, definition.resolvedPath ?? definition.path);

  const [textDraftState, setTextDraftState] = useState<{
    readonly synced: string;
    readonly value: string;
  } | null>(null);

  const renderHeaderLabel = (): ReactElement => (
    <div className="studio-control-header">
      <label className="studio-control-label" htmlFor={inputId}>
        <span>{definition.label}</span>
        {isOverridden ? (
          <span className="studio-override-dot" title="Custom override active" />
        ) : null}
      </label>
      {isOverridden ? (
        <button
          type="button"
          className="studio-reset-chip"
          aria-label={`Reset ${definition.label} to preset default`}
          onClick={() => {
            setTextDraftState(null);
            onUnsetValue(definition.path);
          }}
        >
          Reset
        </button>
      ) : null}
    </div>
  );

  switch (definition.kind) {
    case "select": {
      const currentRaw =
        typeof effectiveValue === "string" || typeof effectiveValue === "number"
          ? String(effectiveValue)
          : "";
      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <select
            id={inputId}
            className="studio-select"
            value={currentRaw}
            onChange={(event) => {
              const matched = definition.options.find(
                (option) => String(option) === event.target.value,
              );
              if (matched !== undefined) {
                onSetValue(definition.path, matched);
              }
            }}
          >
            {definition.options.map((option) => {
              const optStr = String(option);
              const label = definition.optionLabels?.[optStr] ?? optStr;
              return (
                <option key={optStr} value={optStr}>
                  {label}
                </option>
              );
            })}
          </select>
        </div>
      );
    }

    case "boolean": {
      const checked = effectiveValue === true;
      return (
        <div className="studio-control-row studio-control-row-inline">
          <div className="studio-control-label-group">
            <label className="studio-control-label" htmlFor={inputId}>
              <span>{definition.label}</span>
              {isOverridden ? (
                <span className="studio-override-dot" title="Custom override active" />
              ) : null}
            </label>
            {isOverridden ? (
              <button
                type="button"
                className="studio-reset-chip"
                aria-label={`Reset ${definition.label} to preset default`}
                onClick={() => {
                  onUnsetValue(definition.path);
                }}
              >
                Reset
              </button>
            ) : null}
          </div>
          <input
            id={inputId}
            type="checkbox"
            className="studio-checkbox"
            checked={checked}
            onChange={(event) => {
              onSetValue(definition.path, event.target.checked);
            }}
          />
        </div>
      );
    }

    case "number": {
      const numericValue = typeof effectiveValue === "number" ? effectiveValue : undefined;
      if (numericValue === undefined && definition.optional === true) {
        return (
          <div className="studio-control-row">
            {renderHeaderLabel()}
            <div className="studio-inline-actions">
              <span className="studio-muted-value">Inherited (auto)</span>
              <button
                type="button"
                className="studio-mini-button"
                onClick={() => {
                  const seed = Math.max(definition.min, Math.min(definition.max, 0));
                  onSetValue(definition.path, seed);
                }}
              >
                Set custom
              </button>
            </div>
          </div>
        );
      }

      const currentNum = numericValue ?? definition.min;
      const sliderUpper = definition.sliderMax ?? definition.max;
      const clampedSlider = Math.max(definition.min, Math.min(sliderUpper, currentNum));

      const commitNumber = (raw: number): void => {
        if (!Number.isFinite(raw)) {
          return;
        }
        const rounded = definition.integer === true ? Math.round(raw) : raw;
        const bounded = Math.max(definition.min, Math.min(definition.max, rounded));
        onSetValue(definition.path, bounded);
      };

      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <div className="studio-range-group">
            <input
              id={inputId}
              type="range"
              className="studio-range"
              min={definition.min}
              max={sliderUpper}
              step={definition.step}
              value={clampedSlider}
              onChange={(event) => {
                commitNumber(Number(event.target.value));
              }}
            />
            <div className="studio-number-box">
              <input
                type="number"
                className="studio-number-input"
                aria-label={`${definition.label} numeric value`}
                min={definition.min}
                max={definition.max}
                step={definition.step}
                value={currentNum}
                onChange={(event) => {
                  commitNumber(Number(event.target.value));
                }}
              />
              {definition.unit !== undefined ? (
                <span className="studio-unit">{definition.unit}</span>
              ) : null}
            </div>
          </div>
        </div>
      );
    }

    case "color": {
      const currentColor = typeof sourceValue === "string" ? sourceValue : "";
      const fallbackHex = deriveFallbackColorHex(definition.path, compiledTokens);
      const isOptionalUnset = definition.optional === true && currentColor.trim().length === 0;
      const syncedText = isOptionalUnset ? "" : currentColor;
      const displayText = textDraftState?.synced === syncedText ? textDraftState.value : syncedText;
      let pickerHex = "#2563EB";
      if (isHexSix(displayText)) {
        pickerHex = displayText;
      } else if (isHexSix(fallbackHex)) {
        pickerHex = fallbackHex;
      }
      const hasInvalidDraft =
        displayText.trim().length > 0 && !isValidColorInput(displayText.trim());

      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <div className="studio-color-group">
            {isOptionalUnset ? (
              <button
                type="button"
                className="studio-auto-swatch"
                aria-label={`Set custom ${definition.label}`}
                title={`Derived: ${fallbackHex}`}
                onClick={() => {
                  setTextDraftState(null);
                  onSetValue(definition.path, fallbackHex);
                }}
              >
                <span
                  className="studio-swatch-chip"
                  style={{ backgroundColor: fallbackHex }}
                  aria-hidden="true"
                />
                <span>Auto</span>
              </button>
            ) : (
              <input
                type="color"
                className="studio-color-picker"
                aria-label={`${definition.label} color picker`}
                value={pickerHex}
                onChange={(event) => {
                  setTextDraftState(null);
                  onSetValue(definition.path, event.target.value);
                }}
              />
            )}
            <input
              id={inputId}
              type="text"
              className={hasInvalidDraft ? "studio-input studio-input-error" : "studio-input"}
              placeholder={definition.optional === true ? `Auto (${fallbackHex})` : "#2563EB"}
              value={displayText}
              onChange={(event) => {
                const raw = event.target.value;
                setTextDraftState({ synced: syncedText, value: raw });
                const trimmed = raw.trim();
                if (trimmed.length === 0 && definition.optional === true) {
                  onUnsetValue(definition.path);
                  return;
                }
                if (isValidColorInput(trimmed)) {
                  onSetValue(definition.path, trimmed);
                }
              }}
              onBlur={() => {
                setTextDraftState(null);
              }}
            />
          </div>
        </div>
      );
    }

    case "font-stack": {
      const currentStack = isStringArray(effectiveValue) ? effectiveValue : definition.fallback;
      const syncedText = currentStack.join(", ");
      const displayText = textDraftState?.synced === syncedText ? textDraftState.value : syncedText;

      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <input
            id={inputId}
            type="text"
            className="studio-input"
            value={displayText}
            onChange={(event) => {
              const raw = event.target.value;
              setTextDraftState({ synced: syncedText, value: raw });
              const parsed = raw
                .split(",")
                .map((entry) => entry.trim())
                .filter((entry) => entry.length > 0);
              if (parsed.length > 0) {
                onSetValue(definition.path, parsed);
              }
            }}
            onBlur={() => {
              setTextDraftState(null);
            }}
          />
        </div>
      );
    }

    case "cubic-bezier": {
      const currentTuple = isBezierTuple(effectiveValue) ? effectiveValue : definition.fallback;
      const syncedText = formatCubicBezier(currentTuple);
      const displayText = textDraftState?.synced === syncedText ? textDraftState.value : syncedText;
      const isInvalid = parseCubicBezier(displayText) === undefined;

      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <input
            id={inputId}
            type="text"
            className={isInvalid ? "studio-input studio-input-error" : "studio-input"}
            placeholder="0.16, 1, 0.3, 1"
            value={displayText}
            onChange={(event) => {
              const raw = event.target.value;
              setTextDraftState({ synced: syncedText, value: raw });
              const parsed = parseCubicBezier(raw);
              if (parsed !== undefined) {
                onSetValue(definition.path, parsed);
              }
            }}
            onBlur={() => {
              setTextDraftState(null);
            }}
          />
        </div>
      );
    }

    case "light-angle": {
      const mode: "pointer-reactive" | "fixed" =
        typeof effectiveValue === "number" ? "fixed" : "pointer-reactive";
      const angleDeg = typeof effectiveValue === "number" ? effectiveValue : 135;

      return (
        <div className="studio-control-row">
          {renderHeaderLabel()}
          <div className="studio-light-angle-group">
            <select
              id={inputId}
              className="studio-select"
              value={mode}
              onChange={(event) => {
                if (event.target.value === "pointer-reactive") {
                  onSetValue(definition.path, "pointer-reactive");
                } else {
                  onSetValue(definition.path, angleDeg);
                }
              }}
            >
              <option value="pointer-reactive">pointer-reactive</option>
              <option value="fixed">fixed angle</option>
            </select>
            {mode === "fixed" ? (
              <div className="studio-range-group">
                <input
                  type="range"
                  className="studio-range"
                  aria-label="Fixed light angle degrees"
                  min={0}
                  max={360}
                  step={5}
                  value={angleDeg}
                  onChange={(event) => {
                    onSetValue(definition.path, Number(event.target.value));
                  }}
                />
                <div className="studio-number-box">
                  <input
                    type="number"
                    className="studio-number-input"
                    aria-label="Fixed light angle numeric value"
                    min={0}
                    max={360}
                    step={5}
                    value={angleDeg}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) {
                        onSetValue(definition.path, Math.max(0, Math.min(360, next)));
                      }
                    }}
                  />
                  <span className="studio-unit">deg</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      );
    }
  }
}
