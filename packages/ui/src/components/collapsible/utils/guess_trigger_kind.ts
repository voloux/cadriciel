import { isValidElement } from "react";

import { Heading } from "../../heading/index.js";
import { Stack } from "../../stack/index.js";
import { Text } from "../../text/index.js";

import type { ReactNode } from "react";

import type { TriggerKind } from "../../../shared/index.js";

/**
 * What a trigger probably is, for the markup of a server. Text looks like a header right away that
 * way, and does not jump once the page runs in the browser.
 */
export function guessTriggerKind(trigger: ReactNode): TriggerKind {
  return isValidElement(trigger) &&
    (trigger.type === Heading || trigger.type === Stack || trigger.type === Text)
    ? "content"
    : "control";
}
