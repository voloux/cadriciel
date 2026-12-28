import type { ReactNode } from "react";

/** Content that floats above the app without taking its touches, such as a notification. */
export interface NativeOverlay {
  readonly id: string;
  readonly render: () => ReactNode;
}
