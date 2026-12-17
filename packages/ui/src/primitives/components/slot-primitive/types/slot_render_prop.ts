import type { ReactElement } from "react";

export type SlotRenderProp =
  | ReactElement
  | ((props: Readonly<Record<string, unknown>>) => ReactElement);
