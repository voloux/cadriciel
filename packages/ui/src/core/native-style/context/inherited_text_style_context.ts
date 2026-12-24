import { createContext } from "react";

import type { InheritedTextStyle } from "../types/inherited_text_style.js";

export const InheritedTextStyleContext = createContext<InheritedTextStyle | null>(null);
