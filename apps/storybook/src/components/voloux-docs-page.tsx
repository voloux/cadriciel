import {
  Controls,
  Description,
  DocsContext,
  Heading,
  Primary,
  Stories,
  Subtitle,
  Title,
  Unstyled,
  useOf,
} from "@storybook/addon-docs/blocks";
import { useContext, useEffect, useRef, useState } from "react";

import type { CSSProperties, ReactElement } from "react";

type ImportMode = "root" | "subpath";

interface ComponentDocMeta {
  readonly componentName: string;
  readonly domainLabel: string;
  readonly domainSlug: string;
}

interface QuickImportBarProps {
  readonly componentName: string;
  readonly domainLabel: string;
  readonly domainSlug: string;
  readonly isDark: boolean;
}

const PARITY_BADGES: readonly string[] = [
  "React Web",
  "React Native",
  "WCAG 2.2 / APCA",
  "16 Presets",
];

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function readIsDarkFromDocsContext(context: unknown): boolean {
  if (!isRecord(context)) {
    return false;
  }
  const store = context["store"];
  if (!isRecord(store)) {
    return false;
  }
  const userGlobals = store["userGlobals"];
  if (!isRecord(userGlobals)) {
    return false;
  }
  const globals = userGlobals["globals"];
  if (!isRecord(globals)) {
    return false;
  }
  const scheme = globals["scheme"];
  if (scheme === "dark") {
    return true;
  }
  return (
    scheme === "system" &&
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function extractComponentMeta(resolved: unknown): ComponentDocMeta | undefined {
  if (!isRecord(resolved)) {
    return undefined;
  }
  const preparedMeta = resolved["preparedMeta"];
  if (!isRecord(preparedMeta)) {
    return undefined;
  }
  const title = preparedMeta["title"];
  if (typeof title !== "string" || !title.startsWith("Components/")) {
    return undefined;
  }
  const segments = title.split("/");
  const domainSegment = segments[1];
  const leafSegment = segments.at(-1);
  if (
    typeof domainSegment !== "string" ||
    domainSegment.length === 0 ||
    typeof leafSegment !== "string" ||
    leafSegment.length === 0
  ) {
    return undefined;
  }
  const componentName = leafSegment.replaceAll(/\s+/g, "");
  const domainSlug = domainSegment.toLowerCase().replaceAll(/\s+/g, "-");
  return { componentName, domainLabel: domainSegment, domainSlug };
}

function QuickImportBar({
  componentName,
  domainLabel,
  domainSlug,
  isDark,
}: QuickImportBarProps): ReactElement {
  const [importMode, setImportMode] = useState<ImportMode>("root");
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      if (resetTimerRef.current !== undefined) {
        globalThis.clearTimeout(resetTimerRef.current);
      }
    },
    [],
  );

  const importPath = importMode === "root" ? "@voloux/ui" : `@voloux/ui/${domainSlug}`;
  const importSnippet = `import { ${componentName} } from "${importPath}";`;

  function handleSelectMode(nextMode: ImportMode): void {
    setImportMode(nextMode);
    setCopied(false);
    if (resetTimerRef.current !== undefined) {
      globalThis.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = undefined;
    }
  }

  async function copySnippet(): Promise<void> {
    try {
      await globalThis.navigator.clipboard.writeText(importSnippet);
      setCopied(true);
      if (resetTimerRef.current !== undefined) {
        globalThis.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = globalThis.setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = undefined;
      }, 2000);
    } catch {
      setCopied(false);
    }
  }

  const cardStyle: CSSProperties = {
    margin: "16px 0 28px",
    padding: "14px 16px",
    borderRadius: 12,
    border: isDark ? "1px solid rgba(148, 163, 184, 0.22)" : "1px solid #E2E8F0",
    background: isDark ? "rgba(15, 23, 42, 0.72)" : "#F8FAFC",
    color: isDark ? "#F8FAFC" : "#0F172A",
    fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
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
    background: isDark ? "rgba(59, 130, 246, 0.18)" : "#EFF6FF",
    border: isDark ? "1px solid rgba(96, 165, 250, 0.36)" : "1px solid #BFDBFE",
    color: isDark ? "#93C5FD" : "#1D4ED8",
  };

  const metaBadgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    padding: "3px 9px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 500,
    background: isDark ? "rgba(30, 41, 59, 0.9)" : "#FFFFFF",
    border: isDark ? "1px solid rgba(148, 163, 184, 0.22)" : "1px solid #E2E8F0",
    color: isDark ? "#CBD5E1" : "#475569",
  };

  const toggleGroupStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    margin: 0,
    padding: 2,
    borderRadius: 8,
    background: isDark ? "rgba(15, 23, 42, 0.95)" : "#E2E8F0",
    border: isDark ? "1px solid rgba(148, 163, 184, 0.2)" : "1px solid transparent",
    gap: 2,
  };

  function getToggleButtonStyle(active: boolean): CSSProperties {
    let background = "transparent";
    if (active) {
      background = isDark ? "#1E293B" : "#FFFFFF";
    }
    let color = isDark ? "#94A3B8" : "#475569";
    if (active) {
      color = isDark ? "#F8FAFC" : "#0F172A";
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
      boxShadow: active && !isDark ? "0 1px 2px rgba(15, 23, 42, 0.08)" : "none",
      transition: "background 120ms ease, color 120ms ease",
    };
  }

  const codeRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "10px 12px",
    borderRadius: 9,
    background: isDark ? "#0B1120" : "#FFFFFF",
    border: isDark ? "1px solid rgba(148, 163, 184, 0.2)" : "1px solid #E2E8F0",
  };

  const codeStyle: CSSProperties = {
    margin: 0,
    padding: 0,
    fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    fontSize: 12.5,
    lineHeight: 1.5,
    color: isDark ? "#E2E8F0" : "#0F172A",
    background: "transparent",
    border: "none",
    overflowX: "auto",
    whiteSpace: "nowrap",
  };

  let copyBorder = isDark ? "1px solid rgba(148, 163, 184, 0.28)" : "1px solid #CBD5E1";
  let copyBackground = isDark ? "#1E293B" : "#F8FAFC";
  let copyColor = isDark ? "#F8FAFC" : "#0F172A";
  if (copied) {
    copyBorder = "1px solid rgba(16, 185, 129, 0.45)";
    copyBackground = isDark ? "rgba(16, 185, 129, 0.16)" : "#ECFDF5";
    copyColor = isDark ? "#6EE7B7" : "#047857";
  }

  const copyButtonStyle: CSSProperties = {
    appearance: "none",
    flexShrink: 0,
    borderRadius: 7,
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
            {PARITY_BADGES.map((badge) => (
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
                handleSelectMode("root");
              }}
              style={getToggleButtonStyle(importMode === "root")}
            >
              Root
            </button>
            <button
              type="button"
              aria-pressed={importMode === "subpath"}
              onClick={() => {
                handleSelectMode("subpath");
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
            onClick={() => {
              void copySnippet();
            }}
            style={copyButtonStyle}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>
    </Unstyled>
  );
}

export function VolouxDocsPage(): ReactElement {
  const docsContext: unknown = useContext(DocsContext);
  const resolvedMeta: unknown = useOf("meta", ["meta"]);
  const componentMeta = extractComponentMeta(resolvedMeta);
  const isDark = readIsDarkFromDocsContext(docsContext);

  return (
    <>
      <Title />
      <Subtitle />
      <Description />
      {componentMeta !== undefined ? (
        <QuickImportBar
          componentName={componentMeta.componentName}
          domainLabel={componentMeta.domainLabel}
          domainSlug={componentMeta.domainSlug}
          isDark={isDark}
        />
      ) : null}
      <Primary />
      <Heading>Props &amp; Live Controls</Heading>
      <Controls />
      <Stories includePrimary={false} />
    </>
  );
}
