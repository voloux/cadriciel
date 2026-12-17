import type { VolouxMessages } from "./voloux_messages.js";

export interface VolouxI18nContextValue {
  readonly locale: string;
  readonly messages: VolouxMessages;
}
