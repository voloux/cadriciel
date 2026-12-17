import { SELECT_STORY } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";

import { BaseController } from "@voloux/ui/core";

import { WelcomeHeroShowcaseModel } from "../models/welcome_hero_showcase_model.js";

import type { VolouxConfig } from "@voloux/ui/config";

import type { WelcomePresetCard } from "../../../types/welcome_preset_card.js";
import type { WelcomeHeroShowcaseState } from "../types/welcome_hero_showcase_state.js";

export class WelcomeHeroShowcaseController extends BaseController<
  WelcomeHeroShowcaseState,
  WelcomeHeroShowcaseModel
> {
  constructor(model: WelcomeHeroShowcaseModel = new WelcomeHeroShowcaseModel()) {
    super(model);
  }

  navigateToStory(storyId: string): void {
    addons.getChannel().emit(SELECT_STORY, { storyId });
  }

  getActiveCard(): WelcomePresetCard {
    return this.model.getActiveCard();
  }

  getEffectiveConfig(): VolouxConfig {
    return this.model.getEffectiveConfig();
  }

  getSerializedConfig(): string {
    return JSON.stringify(this.model.getEffectiveConfig(), null, 2);
  }

  getInstallSnippet(): string {
    const state = this.getState();
    const effectiveConfig = this.model.getEffectiveConfig();
    return WelcomeHeroShowcaseModel.buildInstallSnippet(
      state.packageManager,
      effectiveConfig.preset,
    );
  }

  usesAmbientBackdrop(): boolean {
    return WelcomeHeroShowcaseModel.isTranslucentPreset(this.model.getEffectiveConfig().preset);
  }

  selectPreset(card: WelcomePresetCard): void {
    this.model.selectPreset(card);
  }

  handleSchemeChange(value: string): void {
    if (value === "light" || value === "dark") {
      this.model.setPreviewScheme(value);
    }
  }

  handlePackageManagerChange(value: string): void {
    if (value === "pnpm" || value === "npm" || value === "yarn" || value === "bun") {
      this.model.setPackageManager(value);
    }
  }

  setActivePreviewTab(tab: string): void {
    this.model.setActivePreviewTab(tab);
  }

  setWorkspaceName(name: string): void {
    this.model.setWorkspaceName(name);
  }

  setConcentricEnabled(enabled: boolean): void {
    this.model.setConcentricEnabled(enabled);
  }

  setApcaGuardEnabled(enabled: boolean): void {
    this.model.setApcaGuardEnabled(enabled);
  }

  advanceAuditScore(): void {
    this.model.advanceAuditScore();
  }

  resetPreviewControls(): void {
    this.model.resetPreviewControls();
  }
}
