import type { PressRippleItem } from "../types/press_ripple_item.js";
import type { RippleTriggerEvent } from "../types/ripple_trigger_event.js";

export class PressRippleController {
  static readonly MAX_CONCURRENT_RIPPLES = 3;
  static readonly RIPPLE_DURATION_MS = 500;
  static readonly FALLBACK_RIPPLE_SIZE = 48;
  static readonly EMPTY_RIPPLES: readonly PressRippleItem[] = [];

  #nextId = 0;
  readonly #timers = new Map<number, ReturnType<typeof setTimeout>>();

  static createRipple(id: number, event?: RippleTriggerEvent): PressRippleItem {
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    let x = PressRippleController.FALLBACK_RIPPLE_SIZE / 2;
    let y = PressRippleController.FALLBACK_RIPPLE_SIZE / 2;
    let size = PressRippleController.FALLBACK_RIPPLE_SIZE;
    let centered = true;

    if (rect !== undefined) {
      const clientX = event?.clientX;
      const clientY = event?.clientY;
      x = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      y = clientY !== undefined ? clientY - rect.top : rect.height / 2;
      const maxDimension = Math.max(rect.width, rect.height);
      size = maxDimension > 0 ? maxDimension * 2 : PressRippleController.FALLBACK_RIPPLE_SIZE;
      centered = clientX === undefined || clientY === undefined;
    }

    return { id, x, y, size, centered };
  }

  static appendRipple(
    prev: readonly PressRippleItem[],
    item: PressRippleItem,
  ): readonly PressRippleItem[] {
    return [...prev.slice(-(PressRippleController.MAX_CONCURRENT_RIPPLES - 1)), item];
  }

  static removeRipple(prev: readonly PressRippleItem[], id: number): readonly PressRippleItem[] {
    return prev.filter((entry) => entry.id !== id);
  }

  trigger(
    event: RippleTriggerEvent | undefined,
    onAdd: (item: PressRippleItem) => void,
    onExpire: (id: number) => void,
  ): void {
    this.#nextId += 1;
    const id = this.#nextId;
    const item = PressRippleController.createRipple(id, event);
    onAdd(item);

    const timer = setTimeout(() => {
      this.#timers.delete(id);
      onExpire(id);
    }, PressRippleController.RIPPLE_DURATION_MS);
    this.#timers.set(id, timer);
  }

  dispose(): void {
    for (const timer of this.#timers.values()) {
      clearTimeout(timer);
    }
    this.#timers.clear();
  }
}
