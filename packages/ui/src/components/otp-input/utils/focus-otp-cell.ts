export function focusOtpCell(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const focusFn: unknown = Reflect.get(node, "focus");
    if (typeof focusFn === "function") {
      Reflect.apply(focusFn, node, []);
    }
  }
}
