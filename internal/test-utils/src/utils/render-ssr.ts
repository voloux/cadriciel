import { renderToStaticMarkup } from "react-dom/server";

import type { ReactElement } from "react";

export function renderSsr(element: ReactElement): string {
  return renderToStaticMarkup(element);
}
