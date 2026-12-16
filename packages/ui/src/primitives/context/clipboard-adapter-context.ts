import { createContext } from "react";

import type { ClipboardAdapter } from "../types/clipboard-adapter.js";

export const ClipboardAdapterContext = createContext<ClipboardAdapter | null>(null);
