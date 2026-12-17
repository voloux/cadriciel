import { BaseView } from "../../core/mvc/index.js";
import { TokenSetModel } from "../models/token_set_model.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";

export class MotionCssVarsView extends BaseView<
  CompiledTokenSet,
  Readonly<Record<string, string>>
> {
  static readonly #FAST_DURATION_MS = 120;
  static readonly #BASE_DURATION_MS = 180;
  static readonly #EXIT_DURATION_MS = 140;

  static render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    return new MotionCssVarsView().render(tokens);
  }

  render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    const { durationScale, reducedMotion, springs, easing } = tokens.config.motion;

    if (reducedMotion === "instant" || durationScale <= 0) {
      return {
        "--vx-motion-scale": "0",
        "--vx-motion-spring-micro-ease": "linear",
        "--vx-motion-spring-micro-duration": "0ms",
        "--vx-motion-spring-standard-ease": "linear",
        "--vx-motion-spring-standard-duration": "0ms",
        "--vx-motion-spring-expressive-ease": "linear",
        "--vx-motion-spring-expressive-duration": "0ms",
        "--vx-motion-ease-standard": "linear",
        "--vx-motion-ease-enter": "linear",
        "--vx-motion-ease-exit": "linear",
        "--vx-motion-duration-fast": "0ms",
        "--vx-motion-duration-base": "0ms",
        "--vx-motion-duration-exit": "0ms",
      };
    }

    const scale = durationScale;
    const micro = TokenSetModel.computeSpringCurve(springs.micro, scale);
    const standard = TokenSetModel.computeSpringCurve(springs.standard, scale);
    const expressive = TokenSetModel.computeSpringCurve(springs.expressive, scale);

    return {
      "--vx-motion-scale": String(scale),
      "--vx-motion-spring-micro-ease": micro.cssLinear,
      "--vx-motion-spring-micro-duration": `${micro.durationMs}ms`,
      "--vx-motion-spring-standard-ease": standard.cssLinear,
      "--vx-motion-spring-standard-duration": `${standard.durationMs}ms`,
      "--vx-motion-spring-expressive-ease": expressive.cssLinear,
      "--vx-motion-spring-expressive-duration": `${expressive.durationMs}ms`,
      "--vx-motion-ease-standard": `cubic-bezier(${easing.standard.join(", ")})`,
      "--vx-motion-ease-enter": `cubic-bezier(${easing.enter.join(", ")})`,
      "--vx-motion-ease-exit": `cubic-bezier(${easing.exit.join(", ")})`,
      "--vx-motion-duration-fast": `${Math.round(MotionCssVarsView.#FAST_DURATION_MS * scale)}ms`,
      "--vx-motion-duration-base": `${Math.round(MotionCssVarsView.#BASE_DURATION_MS * scale)}ms`,
      "--vx-motion-duration-exit": `${Math.round(MotionCssVarsView.#EXIT_DURATION_MS * scale)}ms`,
    };
  }
}
