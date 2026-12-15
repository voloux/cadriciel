export function detectApplePlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const platformString = navigator.platform;
  const userAgent = navigator.userAgent;
  return (
    /mac|iphone|ipad|ipod/i.test(platformString) || /mac os x|iphone|ipad|ipod/i.test(userAgent)
  );
}
