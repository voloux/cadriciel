import { createContext } from "react";

import type { ControlScope } from "../types/control_scope.js";

/** The part of the page that wants to know about the controls inside of it. */
export const ControlScopeContext = createContext<ControlScope | null>(null);
