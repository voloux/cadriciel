/**
 * What an app has passed as a trigger. A `control`, such as a button, takes the press itself.
 * `content`, such as text or an avatar, needs a button around it. So does an `unknown` component on
 * React Native: it does not contain a control of this package, but may be one of the app's own.
 */
export type TriggerKind = "control" | "content" | "unknown";
