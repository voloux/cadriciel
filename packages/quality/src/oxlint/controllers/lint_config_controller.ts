import { defineConfig } from "oxlint";

import { LintConfigModel } from "../models/lint_config_model.js";

import type { OxlintConfig } from "oxlint";

import type { LintConfigOptions } from "../types/lint_config_options.js";

export class LintConfigController {
  readonly #model: LintConfigModel;

  constructor(options: LintConfigOptions = {}) {
    this.#model = new LintConfigModel(options);
  }

  static create(options: LintConfigOptions = {}): OxlintConfig {
    return new LintConfigController(options).build();
  }

  build(): OxlintConfig {
    return defineConfig(this.#model.resolveConfig());
  }
}
