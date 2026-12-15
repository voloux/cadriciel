const NON_BROWSER_DOM_PATTERN = /HappyDOM|jsdom/i;

export function supportsCssMotion(): boolean {
  const ctor: unknown = Reflect.get(globalThis, "HTMLElement");
  if (typeof ctor !== "function") {
    return false;
  }

  const proto: unknown = Reflect.get(ctor, "prototype");
  if (typeof proto !== "object" || proto === null) {
    return false;
  }

  if (typeof Reflect.get(proto, "getAnimations") !== "function") {
    return false;
  }

  const nav: unknown = Reflect.get(globalThis, "navigator");
  if (typeof nav === "object" && nav !== null) {
    const userAgent: unknown = Reflect.get(nav, "userAgent");
    if (typeof userAgent === "string" && NON_BROWSER_DOM_PATTERN.test(userAgent)) {
      return false;
    }
  }

  return true;
}
