import type { CSSProperties } from "react";

/** Takes back what browsers set on popovers. Only the panel itself can be pressed. */
export const anchorLayerStyle: CSSProperties = {
  position: "fixed",
  inset: "auto",
  // Browsers hide a popover until it is shown, but its content is measured before that.
  display: "block",
  margin: 0,
  padding: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  overflow: "visible",
  pointerEvents: "none",
};
