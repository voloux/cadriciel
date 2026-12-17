import { createContext } from "react";

import type { ClipboardAdapter } from "../types/clipboard_adapter.js";

export const ClipboardAdapterContext = createContext<ClipboardAdapter | null>(null);
