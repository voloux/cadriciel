import { ConfigController } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";

import { BuilderConfigController } from "../../../builder-config/index.ts";
import { ConfigControlRowModel } from "../models/config_control_row_model.ts";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ConfigControlRowState } from "../types/config_control_row_state.ts";

export class ConfigControlRowController extends BaseController<
  ConfigControlRowState,
  ConfigControlRowModel
> {
  constructor(model: ConfigControlRowModel = new ConfigControlRowModel()) {
    super(model);
  }

  static getPathValue(source: unknown, path: string): unknown {
    return BuilderConfigController.getPathValue(source, path);
  }

  static isValidColorInput(value: string): boolean {
    return ConfigController.isValidColorInput(value);
  }

  static isHexSix(value: string): boolean {
    return /^#[\dA-Fa-f]{6}$/.test(value);
  }

  static isStringArray(value: unknown): value is readonly string[] {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
  }

  static isBezierTuple(value: unknown): value is readonly [number, number, number, number] {
    return (
      Array.isArray(value) &&
      value.length === 4 &&
      value.every((entry) => typeof entry === "number" && Number.isFinite(entry))
    );
  }

  static formatCubicBezier(value: readonly [number, number, number, number]): string {
    return value.join(", ");
  }

  static parseCubicBezier(raw: string): readonly [number, number, number, number] | undefined {
    const parts = raw
      .split(",")
      .map((entry) => Number(entry.trim()))
      .filter((entry) => Number.isFinite(entry));
    if (parts.length !== 4) {
      return undefined;
    }
    const [x1, y1, x2, y2] = parts;
    if (
      x1 === undefined ||
      y1 === undefined ||
      x2 === undefined ||
      y2 === undefined ||
      x1 < 0 ||
      x1 > 1 ||
      x2 < 0 ||
      x2 > 1
    ) {
      return undefined;
    }
    return [x1, y1, x2, y2];
  }

  static deriveFallbackColorHex(path: string, tokens: CompiledTokenSet): string {
    const { light, dark } = tokens;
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
      case "color.borderStrong.light": {
        return light.borderStrong;
      }
      case "color.borderStrong.dark": {
        return dark.borderStrong;
      }
      default: {
        return light.ramps.brand.step9;
      }
    }
  }

  setTextDraft(synced: string, value: string): void {
    this.model.setTextDraft({ synced, value });
  }

  clearTextDraft(): void {
    this.model.clearTextDraft();
  }
}
