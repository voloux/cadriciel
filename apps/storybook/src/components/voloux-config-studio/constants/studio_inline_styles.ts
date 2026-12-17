import type { CSSProperties } from "react";

export const studioInlineStyles: {
  readonly row: CSSProperties;
  readonly input: CSSProperties;
  readonly secondaryButton: CSSProperties;
} = {
  row: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  input: {
    width: "100%",
    padding: "4px 6px",
    borderRadius: 6,
    border: "1px solid var(--vx-border-strong)",
    backgroundColor: "var(--vx-canvas)",
    color: "var(--vx-fg)",
    fontSize: 12,
    boxSizing: "border-box",
  },
  secondaryButton: {
    padding: "4px 8px",
    borderRadius: 6,
    border: "1px solid var(--vx-border-strong)",
    backgroundColor: "var(--vx-canvas)",
    color: "var(--vx-fg)",
    cursor: "pointer",
    fontSize: 11,
  },
};
