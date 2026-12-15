const APPLE_PLATFORM_REGEX = /Mac|iPhone|iPad|iPod/i;

export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const source = navigator.platform.length > 0 ? navigator.platform : navigator.userAgent;
  return APPLE_PLATFORM_REGEX.test(source);
}
