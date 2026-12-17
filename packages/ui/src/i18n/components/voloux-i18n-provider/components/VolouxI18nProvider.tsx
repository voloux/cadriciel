import { useContext, useMemo } from "react";

import { VolouxI18nContext } from "../../../context/voloux_i18n_context.js";

import type { ReactElement } from "react";

import type { VolouxI18nContextValue } from "../../../types/voloux_i18n_context_value.js";
import type { VolouxI18nProviderProps } from "../../../types/voloux_i18n_provider_props.js";

export function VolouxI18nProvider(props: VolouxI18nProviderProps): ReactElement {
  const parent = useContext(VolouxI18nContext);
  const { locale, messages, children } = props;

  const value = useMemo<VolouxI18nContextValue>(() => {
    const nextLocale = locale ?? parent.locale;
    if (messages === undefined) {
      return nextLocale === parent.locale
        ? parent
        : { locale: nextLocale, messages: parent.messages };
    }
    return { locale: nextLocale, messages: { ...parent.messages, ...messages } };
  }, [locale, messages, parent]);

  return <VolouxI18nContext value={value}>{children}</VolouxI18nContext>;
}
