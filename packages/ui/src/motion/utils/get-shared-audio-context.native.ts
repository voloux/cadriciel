/**
 * Native counterpart of the web shared `AudioContext`: React Native has no Web Audio, so there is
 * never a context to share. Kept so both motion entrypoints export the same names.
 */
export function getSharedAudioContext(): null {
  return null;
}
