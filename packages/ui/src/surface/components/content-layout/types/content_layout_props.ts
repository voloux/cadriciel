import type { ReactNode } from "react";

export interface ContentLayoutProps {
  readonly children?: ReactNode | undefined;
  /** The web style of the container around the content, as given to `Box` or `SurfaceFrame`. */
  readonly style?: object | undefined;
  /** The writing direction of the container, if it has one of its own. */
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  /** Whether the container scrolls by itself, so that its content needs no scroll view. */
  readonly isScrollView?: boolean | undefined;
}
