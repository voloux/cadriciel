import { useEffect, useRef } from "react";

import { ShortcutRegistryController } from "@voloux/ui/core";
import { PlatformDetectorController } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import { DomInteractionController } from "../../shared/controllers/dom_interaction_controller.js";

import type { ShortcutKeyEvent, ShortcutOptions } from "@voloux/ui/core";

export function useKeyboardShortcut(options: ShortcutOptions): void {
  const config = useVolouxConfig();
  const handlerRef = useRef(options.handler);

  useEffect(() => {
    handlerRef.current = options.handler;
  }, [options.handler]);

  const isEnabled = (options.enabled ?? true) && config.interaction.shortcuts.enabled;
  const chordTimeoutMs = config.interaction.shortcuts.chordTimeoutMs;

  useEffect(() => {
    ShortcutRegistryController.setChordTimeoutMs(chordTimeoutMs);
  }, [chordTimeoutMs]);

  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }

    const hostDocument = DomInteractionController.getHostDocument();
    if (hostDocument === undefined) {
      return undefined;
    }

    const bindingId = ShortcutRegistryController.register({
      combo: options.combo,
      scopeDepth: options.scopeDepth,
      allowInEditable: options.allowInEditable,
      preventDefault: options.preventDefault,
      handler: (event): void => {
        handlerRef.current(event);
      },
    });

    const handleKeyDown = (event: KeyboardEvent): void => {
      const key: unknown = Reflect.get(event, "key");
      // Chrome reports a field that it fills in with a `keydown` without a key.
      if (typeof key !== "string") {
        return;
      }
      const legacyKeyCode: unknown = Reflect.get(event, "keyCode");
      const normalized: ShortcutKeyEvent = {
        key,
        code: event.code,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        repeat: event.repeat,
        isComposing: event.isComposing,
        keyCode: typeof legacyKeyCode === "number" ? legacyKeyCode : undefined,
        defaultPrevented: event.defaultPrevented,
        target: DomInteractionController.getEventPath(event)[0] ?? event.target,
        nativeEvent: event,
        preventDefault: (): void => {
          event.preventDefault();
        },
      };
      ShortcutRegistryController.dispatchKeyEvent(
        normalized,
        PlatformDetectorController.isApplePlatform(),
      );
    };

    hostDocument.addEventListener("keydown", handleKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", handleKeyDown);
      ShortcutRegistryController.unregister(bindingId);
    };
  }, [
    isEnabled,
    options.allowInEditable,
    options.combo,
    options.preventDefault,
    options.scopeDepth,
  ]);
}
