import { useContext, useLayoutEffect } from "react";

import { ControlScopeContext } from "../context/control_scope_context.js";

/** Tells the scope around it that the calling component draws something that can be pressed. */
export function useControlRegistration(isControl = true): void {
  const scope = useContext(ControlScopeContext);
  useLayoutEffect(
    () => (isControl && scope !== null ? scope.addControl() : undefined),
    [isControl, scope],
  );
}
