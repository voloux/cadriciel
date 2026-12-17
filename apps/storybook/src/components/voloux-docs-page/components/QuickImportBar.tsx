import { Unstyled } from "@storybook/addon-docs/blocks";

import { docsParityBadges } from "../constants/docs_parity_badges.js";

import type { CSSProperties, ReactElement } from "react";

import type { QuickImportBarProps } from "../types/quick_import_bar_props.js";

export function QuickImportBar({
  componentName,
  domainLabel,
  isDark,
  importMode,
  importSnippet,
  copied,
  onSelectMode,
  onCopy,
}: QuickImportBarProps): ReactElement {
  const cardStyle: CSSProperties = {
    margin: "16px 0 28px",
    padding: "16px 18px",
    borderRadius: 16,
    border: isDark ? "1px solid #56606D" : "1px solid #B0B9C4",
    background: isDark ? "#2B333E" : "#FFFFFF",
    color: isDark ? "#F5F1EB" : "#1F1B15",
    fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
    boxShadow: isDark
      ? "0 1px 2px rgba(12, 16, 21, 0.4), 0 4px 10px rgba(12, 16, 21, 0.25)"
      : "0 1px 2px rgba(12, 16, 21, 0.12), 0 1px 3px rgba(12, 16, 21, 0.08)",
    display: "flex",
    flexDirection: "column",
    gap: 12,
  };

  const headerRowStyle: CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  };

  const badgeGroupStyle: CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  };

  const domainBadgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    padding: "3px 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 600,
    letterSpacing: "0.01em",
    background: isDark ? "#0A1931" : "#EFF5FF",
    border: isDark ? "1px solid #7190C1" : "1px solid #B0B9C4",
    color: isDark ? "#95B0D9" : "#122645",
  };

  const metaBadgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    padding: "3px 9px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 500,
    background: isDark ? "#161B23" : "#F7FAFE",
    border: isDark ? "1px solid #3E4753" : "1px solid #CCD5DF",
    color: isDark ? "#D0CAC0" : "#5B5448",
  };

  const toggleGroupStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    margin: 0,
    padding: 2,
    borderRadius: 8,
    background: isDark ? "#161B23" : "#E2E9F2",
    border: isDark ? "1px solid #3E4753" : "1px solid #CCD5DF",
    gap: 2,
  };

  const getToggleButtonStyle = (active: boolean): CSSProperties => {
    let background = "transparent";
    if (active) {
      background = isDark ? "#3E4753" : "#FFFFFF";
    }
    let color = isDark ? "#B5ADA2" : "#5B5448";
    if (active) {
      color = isDark ? "#F5F1EB" : "#122645";
    }
    return {
      appearance: "none",
      border: "none",
      borderRadius: 6,
      padding: "4px 10px",
      fontSize: 12,
      fontWeight: active ? 600 : 500,
      fontFamily: "inherit",
      cursor: "pointer",
      background,
      color,
      boxShadow: active && !isDark ? "0 1px 2px rgba(12, 16, 21, 0.1)" : "none",
      transition: "background 120ms ease, color 120ms ease",
    };
  };

  const codeRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "10px 12px",
    borderRadius: 10,
    background: isDark ? "#0C1015" : "#F7FAFE",
    border: isDark ? "1px solid #3E4753" : "1px solid #CCD5DF",
  };

  const codeStyle: CSSProperties = {
    margin: 0,
    padding: 0,
    fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    fontSize: 12.5,
    lineHeight: 1.5,
    color: isDark ? "#F5F1EB" : "#1F1B15",
    background: "transparent",
    border: "none",
    overflowX: "auto",
    whiteSpace: "nowrap",
  };

  let copyBorder = isDark ? "1px solid #56606D" : "1px solid #B0B9C4";
  let copyBackground = isDark ? "#3E4753" : "#FFFFFF";
  let copyColor = isDark ? "#F5F1EB" : "#122645";
  if (copied) {
    copyBorder = isDark ? "1px solid #295848" : "1px solid #B6D7CA";
    copyBackground = isDark ? "#0E2C22" : "#EAF7F2";
    copyColor = isDark ? "#508975" : "#3B6E5C";
  }

  const copyButtonStyle: CSSProperties = {
    appearance: "none",
    flexShrink: 0,
    borderRadius: 8,
    padding: "5px 12px",
    fontSize: 12,
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
    border: copyBorder,
    background: copyBackground,
    color: copyColor,
    transition: "background 120ms ease, border-color 120ms ease, color 120ms ease",
  };

  return (
    <Unstyled>
      <section aria-label="Quick import and platform parity" style={cardStyle}>
        <div style={headerRowStyle}>
          <div style={badgeGroupStyle}>
            <span style={domainBadgeStyle}>{domainLabel}</span>
            {docsParityBadges.map((badge) => (
              <span key={badge} style={metaBadgeStyle}>
                {badge}
              </span>
            ))}
          </div>
          <fieldset aria-label="Import path style" style={toggleGroupStyle}>
            <button
              type="button"
              aria-pressed={importMode === "root"}
              onClick={() => {
                onSelectMode("root");
              }}
              style={getToggleButtonStyle(importMode === "root")}
            >
              Root
            </button>
            <button
              type="button"
              aria-pressed={importMode === "subpath"}
              onClick={() => {
                onSelectMode("subpath");
              }}
              style={getToggleButtonStyle(importMode === "subpath")}
            >
              Subpath
            </button>
          </fieldset>
        </div>
        <div style={codeRowStyle}>
          <code style={codeStyle}>{importSnippet}</code>
          <button
            type="button"
            aria-label={`Copy ${importMode} import for ${componentName}`}
            onClick={onCopy}
            style={copyButtonStyle}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>
    </Unstyled>
  );
}
