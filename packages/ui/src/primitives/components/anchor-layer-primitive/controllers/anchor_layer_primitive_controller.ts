/** Shows an element in the browser's top layer and keeps it over the element it is declared in. */
export class AnchorLayerPrimitiveController {
  /** How long the anchor has to rest until its place is no longer read on every frame. */
  static readonly REST_MS = 400;

  static isSupported(): boolean {
    return "HTMLElement" in globalThis && "showPopover" in globalThis.HTMLElement.prototype;
  }

  /** Returns a function that takes the element out of the top layer again. */
  static attach(layer: HTMLElement): () => void {
    const anchor = layer.parentElement;
    const { ownerDocument } = layer;
    const view = ownerDocument.defaultView;
    if (anchor === null || view === null) {
      return (): void => undefined;
    }

    let frame: number | null = null;
    let movedAt = 0;
    let place = "";

    const follow = (): boolean => {
      const { left, top, width, height } = anchor.getBoundingClientRect();
      const nextPlace = [left, top, width, height].join(" ");
      if (nextPlace === place) {
        return false;
      }
      place = nextPlace;
      layer.style.setProperty("left", `${String(left)}px`);
      layer.style.setProperty("top", `${String(top)}px`);
      layer.style.setProperty("width", `${String(width)}px`);
      layer.style.setProperty("height", `${String(height)}px`);
      return true;
    };

    const handleFrame = (now: number): void => {
      if (follow()) {
        movedAt = now;
      }
      frame =
        now - movedAt < AnchorLayerPrimitiveController.REST_MS
          ? view.requestAnimationFrame(handleFrame)
          : null;
    };

    // Scrolling, resizing, and animations move the anchor, often for more than one frame.
    const handleMovement = (): void => {
      follow();
      movedAt = view.performance.now();
      frame ??= view.requestAnimationFrame(handleFrame);
    };

    handleMovement();
    AnchorLayerPrimitiveController.#toggle(layer, "showPopover");

    const observer = "ResizeObserver" in view ? new view.ResizeObserver(handleMovement) : null;
    observer?.observe(anchor);
    observer?.observe(ownerDocument.documentElement);
    view.addEventListener("resize", handleMovement);
    view.addEventListener("scroll", handleMovement, { capture: true, passive: true });
    ownerDocument.addEventListener("transitionrun", handleMovement, true);
    ownerDocument.addEventListener("animationstart", handleMovement, true);

    return (): void => {
      if (frame !== null) {
        view.cancelAnimationFrame(frame);
      }
      observer?.disconnect();
      view.removeEventListener("resize", handleMovement);
      view.removeEventListener("scroll", handleMovement, true);
      ownerDocument.removeEventListener("transitionrun", handleMovement, true);
      ownerDocument.removeEventListener("animationstart", handleMovement, true);
      AnchorLayerPrimitiveController.#toggle(layer, "hidePopover");
    };
  }

  static #toggle(layer: HTMLElement, action: "showPopover" | "hidePopover"): void {
    const toggle: unknown = Reflect.get(layer, action);
    if (typeof toggle !== "function") {
      return;
    }
    try {
      Reflect.apply(toggle, layer, []);
    } catch {
      // The element is already shown, already hidden, or no longer in the document.
    }
  }
}
