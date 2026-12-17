import { createContext } from "react";

import { enMessages } from "../constants/en_messages.js";

import type { VolouxI18nContextValue } from "../types/voloux_i18n_context_value.js";

export const VolouxI18nContext = createContext<VolouxI18nContextValue>({
  locale: "en-US",
  messages: enMessages,
});
