import { BaseModel } from "@voloux/ui/core";

import { welcomeShowcasePresets } from "../../../constants/welcome_showcase_presets.js";
import { welcomeShellConfig } from "../constants/welcome_shell_config.js";

import type { VolouxConfig } from "@voloux/ui/config";

import type { WelcomePresetCard } from "../../../types/welcome_preset_card.js";
import type { PackageManagerId } from "../types/package_manager_id.js";
import type { PreviewScheme } from "../types/preview_scheme.js";
import type { WelcomeHeroShowcaseState } from "../types/welcome_hero_showcase_state.js";

export class WelcomeHeroShowcaseModel extends BaseModel<WelcomeHeroShowcaseState> {
  constructor() {
    const initialCard = welcomeShowcasePresets[0];
    super({
      selectedId: initialCard?.id ?? "voloux-uniform",
      previewScheme:
        initialCard !== undefined
          ? WelcomeHeroShowcaseModel.getDefaultScheme(initialCard)
          : "light",
      packageManager: "pnpm",
      activePreviewTab: "workspace",
      workspaceName: "voloux-production",
      concentricEnabled: true,
      apcaGuardEnabled: true,
      releaseScore: 92,
    });
  }

  static getDefaultScheme(card: WelcomePresetCard): PreviewScheme {
    return card.config.color?.scheme === "dark" ? "dark" : "light";
  }

  static isTranslucentPreset(preset: VolouxConfig["preset"]): boolean {
    return preset === "liquid-glass" || preset === "frosted-acrylic";
  }

  static buildInstallSnippet(pm: PackageManagerId, presetName: VolouxConfig["preset"]): string {
    switch (pm) {
      case "pnpm": {
        return `pnpm add @voloux/ui\npnpm exec voloux-ui init --preset ${presetName}\npnpm exec voloux-ui audit-contrast`;
      }
      case "npm": {
        return `npm install @voloux/ui\nnpx voloux-ui init --preset ${presetName}\nnpx voloux-ui audit-contrast`;
      }
      case "yarn": {
        return `yarn add @voloux/ui\nyarn voloux-ui init --preset ${presetName}\nyarn voloux-ui audit-contrast`;
      }
      case "bun": {
        return `bun add @voloux/ui\nbunx voloux-ui init --preset ${presetName}\nbunx voloux-ui audit-contrast`;
      }
    }
  }

  getActiveCard(): WelcomePresetCard {
    const { selectedId } = this.getState();
    const found = welcomeShowcasePresets.find((item) => item.id === selectedId);
    if (found !== undefined) {
      return found;
    }
    return (
      welcomeShowcasePresets[0] ?? {
        id: "voloux-uniform",
        label: "Voloux Uniform",
        category: "foundation",
        tagline:
          "Official Voloux Light foundation: cool slate surfaces, deep navy actions, and warm gold accents",
        config: welcomeShellConfig,
      }
    );
  }

  getEffectiveConfig(): VolouxConfig {
    const activeCard = this.getActiveCard();
    const { previewScheme } = this.getState();
    return { ...activeCard.config, color: { ...activeCard.config.color, scheme: previewScheme } };
  }

  selectPreset(card: WelcomePresetCard): void {
    this.updateState((prev) => ({
      ...prev,
      selectedId: card.id,
      previewScheme: WelcomeHeroShowcaseModel.getDefaultScheme(card),
    }));
  }

  setPreviewScheme(scheme: PreviewScheme): void {
    this.updateState((prev) =>
      prev.previewScheme === scheme ? prev : { ...prev, previewScheme: scheme },
    );
  }

  setPackageManager(packageManager: PackageManagerId): void {
    this.updateState((prev) =>
      prev.packageManager === packageManager ? prev : { ...prev, packageManager },
    );
  }

  setActivePreviewTab(activePreviewTab: string): void {
    this.updateState((prev) =>
      prev.activePreviewTab === activePreviewTab ? prev : { ...prev, activePreviewTab },
    );
  }

  setWorkspaceName(workspaceName: string): void {
    this.updateState((prev) =>
      prev.workspaceName === workspaceName ? prev : { ...prev, workspaceName },
    );
  }

  setConcentricEnabled(concentricEnabled: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      concentricEnabled,
      releaseScore: concentricEnabled ? 92 : 76,
    }));
  }

  setApcaGuardEnabled(apcaGuardEnabled: boolean): void {
    this.updateState((prev) =>
      prev.apcaGuardEnabled === apcaGuardEnabled ? prev : { ...prev, apcaGuardEnabled },
    );
  }

  advanceAuditScore(): void {
    this.updateState((prev) => ({
      ...prev,
      releaseScore: prev.releaseScore >= 100 ? 84 : prev.releaseScore + 4,
    }));
  }

  resetPreviewControls(): void {
    this.updateState((prev) => ({
      ...prev,
      workspaceName: "voloux-production",
      concentricEnabled: true,
      apcaGuardEnabled: true,
      releaseScore: 92,
    }));
  }
}
