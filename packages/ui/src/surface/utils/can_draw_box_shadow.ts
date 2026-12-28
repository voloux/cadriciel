/**
 * Whether this React Native app draws `boxShadow` as a browser does: with the new architecture, and
 * on Android from version 9 on. Elsewhere, a frame has one plain drop shadow.
 */
export function canDrawBoxShadow(platform: {
  readonly OS: string;
  readonly Version?: number | string | undefined;
}): boolean {
  const newArchitecture: unknown = Reflect.get(globalThis, "nativeFabricUIManager");
  const isRecent = platform.OS !== "android" || Number(platform.Version) >= 28;
  return newArchitecture !== undefined && newArchitecture !== null && isRecent;
}
