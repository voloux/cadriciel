export class ShakeOnInvalidController {
  static readonly BASE_SHAKE_MS = 320;
  static readonly BASE_CLEAR_MS = 340;
  static readonly MIN_DURATION_MS = 50;

  static normalizeScale(durationScale: number): number {
    return Math.max(0, durationScale);
  }

  static shouldTriggerShake(
    prevInvalid: boolean,
    nextInvalid: boolean,
    reducedMotion: boolean,
    durationScale: number,
  ): boolean {
    const scale = ShakeOnInvalidController.normalizeScale(durationScale);
    return !prevInvalid && nextInvalid && !reducedMotion && scale > 0;
  }

  static resolveClearDelayMs(durationScale: number): number {
    const scale = ShakeOnInvalidController.normalizeScale(durationScale);
    return Math.max(
      ShakeOnInvalidController.MIN_DURATION_MS,
      Math.round(ShakeOnInvalidController.BASE_CLEAR_MS * scale),
    );
  }

  static resolveAnimation(
    shaking: boolean,
    reducedMotion: boolean,
    durationScale: number,
  ): string | undefined {
    const scale = ShakeOnInvalidController.normalizeScale(durationScale);
    if (!shaking || reducedMotion || scale <= 0) {
      return undefined;
    }

    const animMs = Math.max(
      ShakeOnInvalidController.MIN_DURATION_MS,
      Math.round(ShakeOnInvalidController.BASE_SHAKE_MS * scale),
    );
    return `vx-shake ${String(animMs)}ms var(--vx-motion-ease-standard, ease-in-out)`;
  }

  shouldTriggerShake(
    prevInvalid: boolean,
    nextInvalid: boolean,
    reducedMotion: boolean,
    durationScale: number,
  ): boolean {
    return ShakeOnInvalidController.shouldTriggerShake(
      prevInvalid,
      nextInvalid,
      reducedMotion,
      durationScale,
    );
  }

  resolveClearDelayMs(durationScale: number): number {
    return ShakeOnInvalidController.resolveClearDelayMs(durationScale);
  }

  resolveAnimation(
    shaking: boolean,
    reducedMotion: boolean,
    durationScale: number,
  ): string | undefined {
    return ShakeOnInvalidController.resolveAnimation(shaking, reducedMotion, durationScale);
  }
}
