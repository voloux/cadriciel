/**
 * Native counterpart of the web shared `AudioContext`: React Native has no Web Audio, so there is
 * never a context to share. Kept so all motion entrypoints export the same controller class.
 */
export class AudioContextController {
  static getSharedAudioContext(): null {
    return null;
  }

  getSharedAudioContext(): null {
    return null;
  }
}
