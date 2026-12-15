import { createContext } from "react";

import type { InheritedTextStyle } from "../types/inherited-text-style.js";

export const InheritedTextStyleContext = createContext<InheritedTextStyle | null>(null);
