import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export function useMvcController<
  TState,
  TController extends {
    readonly getState: () => Readonly<TState>;
    readonly subscribe: (listener: () => void) => () => void;
    readonly mount: () => void;
    readonly unmount: () => void;
    readonly runSilent?: <TResult>(fn: () => TResult) => TResult;
  },
>(
  factory: () => TController,
  sync?: (controller: TController) => void,
): readonly [Readonly<TState>, TController] {
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and never replaced.
  const [controller] = useState<TController>(factory);

  if (sync !== undefined) {
    if (controller.runSilent !== undefined) {
      controller.runSilent(() => {
        sync(controller);
      });
    } else {
      sync(controller);
    }
  }

  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback((): Readonly<TState> => controller.getState(), [controller]);

  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    controller.mount();
    return (): void => {
      controller.unmount();
    };
  }, [controller]);

  return [state, controller] as const;
}
