import { AudioContextController as WebAudioContextController } from "./audio_context_controller.web.js";

export class AudioContextController {
  static getSharedAudioContext(): AudioContext | null {
    return WebAudioContextController.getSharedAudioContext();
  }

  getSharedAudioContext(): AudioContext | null {
    return AudioContextController.getSharedAudioContext();
  }
}
