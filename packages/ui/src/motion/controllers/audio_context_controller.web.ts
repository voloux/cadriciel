export class AudioContextController {
  static #sharedAudioContext: AudioContext | null = null;

  /**
   * The one lazily created `AudioContext` every tactile-audio caller on the page plays through.
   * Browsers cap the number of live contexts (about six in Chrome), so one context per component
   * silently loses audio on screens with many interactive controls. The shared context is never
   * closed by its callers. Returns `null` where Web Audio is unavailable (SSR, old browsers) or the
   * context cannot be constructed.
   */
  static getSharedAudioContext(): AudioContext | null {
    const AudioContextConstructor = globalThis.AudioContext;
    if (typeof AudioContextConstructor !== "function") {
      return null;
    }

    if (
      AudioContextController.#sharedAudioContext !== null &&
      AudioContextController.#sharedAudioContext.state !== "closed" &&
      AudioContextController.#sharedAudioContext instanceof AudioContextConstructor
    ) {
      return AudioContextController.#sharedAudioContext;
    }

    try {
      AudioContextController.#sharedAudioContext = new AudioContextConstructor();
    } catch {
      AudioContextController.#sharedAudioContext = null;
    }
    return AudioContextController.#sharedAudioContext;
  }

  getSharedAudioContext(): AudioContext | null {
    return AudioContextController.getSharedAudioContext();
  }
}
