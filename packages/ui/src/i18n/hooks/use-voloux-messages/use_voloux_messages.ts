import { useContext } from "react";

import { VolouxI18nContext } from "../../context/voloux_i18n_context.js";

import type { VolouxI18nContextValue } from "../../types/voloux_i18n_context_value.js";

export function useVolouxMessages(): VolouxI18nContextValue {
  return useContext(VolouxI18nContext);
}
