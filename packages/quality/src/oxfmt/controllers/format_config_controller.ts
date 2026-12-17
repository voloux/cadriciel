import { defineConfig } from "oxfmt";

import { FormatConfigModel } from "../models/format_config_model.js";

import type { OxfmtConfig } from "oxfmt";

import type { FormatConfigOptions } from "../types/format_config_options.js";

export class FormatConfigController {
  readonly #model: FormatConfigModel;

  constructor(overrides: FormatConfigOptions = {}) {
    this.#model = new FormatConfigModel(overrides);
  }

  static create(overrides: FormatConfigOptions = {}): OxfmtConfig {
    return new FormatConfigController(overrides).build();
  }

  build(): OxfmtConfig {
    return defineConfig(this.#model.merge());
  }
}
