"use client";

import { useMemo, useState } from "react";

import { emitTailwindThemeCss, emitWebCss } from "@voloux/ui/tokens";

import type { ReactElement } from "react";

import type { SemanticTone, TonalRamp } from "@voloux/ui/tokens";

import type { ConfigJsonAuditPanelProps } from "../types/config-json-audit-panel-props";

type AuditFilter = "all" | "light" | "dark" | "failed";
type CssExportMode = "web" | "tailwind";

const SEMANTIC_TONES: readonly SemanticTone[] = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
];

const RAMP_STEPS: ReadonlyArray<Exclude<keyof TonalRamp, "onSolid">> = [
  "step1",
  "step2",
  "step3",
  "step4",
  "step5",
  "step6",
  "step7",
  "step8",
  "step9",
  "step10",
  "step11",
  "step12",
];

export function ConfigJsonAuditPanel({
  config,
  resolvedConfig,
  compiledTokens,
  auditEntries,
  failedAuditCount,
  importStatus,
  onBuildExportJson,
  onDownloadJson,
  onTriggerFileImport,
  onImportJsonString,
}: ConfigJsonAuditPanelProps): ReactElement {
  const [jsonExportMode, setJsonExportMode] = useState<"clean" | "full">("clean");
  const [cssExportMode, setCssExportMode] = useState<CssExportMode>("web");
  const [rampScheme, setRampScheme] = useState<"light" | "dark">(
    resolvedConfig.color.scheme === "dark" ? "dark" : "light",
  );
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("all");
  const [draftState, setDraftState] = useState<{
    readonly base: string;
    readonly value: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedCss, setCopiedCss] = useState(false);

  const formattedJson = useMemo(
    () => onBuildExportJson(jsonExportMode),
    [jsonExportMode, onBuildExportJson],
  );
  const activeJsonText = draftState?.base === formattedJson ? draftState.value : formattedJson;
  const isDirty = draftState?.base === formattedJson;

  const compiledCss = useMemo(
    () =>
      cssExportMode === "tailwind"
        ? emitTailwindThemeCss(compiledTokens)
        : emitWebCss(compiledTokens),
    [compiledTokens, cssExportMode],
  );

  const filteredAudit = useMemo(() => {
    if (auditFilter === "failed") {
      return auditEntries.filter((entry) => !entry.passed);
    }
    if (auditFilter === "light" || auditFilter === "dark") {
      return auditEntries.filter((entry) => entry.scheme === auditFilter);
    }
    return auditEntries;
  }, [auditEntries, auditFilter]);

  const activeRampTokens = rampScheme === "dark" ? compiledTokens.dark : compiledTokens.light;

  const handleCopyJson = (): void => {
    void navigator.clipboard.writeText(activeJsonText);
    setCopiedJson(true);
    globalThis.setTimeout(() => {
      setCopiedJson(false);
    }, 1500);
  };

  const handleCopyCss = (): void => {
    void navigator.clipboard.writeText(compiledCss);
    setCopiedCss(true);
    globalThis.setTimeout(() => {
      setCopiedCss(false);
    }, 1500);
  };

  return (
    <div className="studio-json-panel">
      <section className="studio-section-block">
        <div className="studio-section-title-row">
          <h3 className="studio-group-heading">Configuration JSON</h3>
          <fieldset className="studio-segmented-mini" aria-label="JSON export detail">
            <button
              type="button"
              className={jsonExportMode === "clean" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setDraftState(null);
                setJsonExportMode("clean");
              }}
            >
              Clean
            </button>
            <button
              type="button"
              className={jsonExportMode === "full" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setDraftState(null);
                setJsonExportMode("full");
              }}
            >
              Full Resolved
            </button>
          </fieldset>
        </div>

        <div className="studio-button-bar">
          <button
            type="button"
            className="studio-btn-primary"
            onClick={() => {
              const applied = onImportJsonString(activeJsonText, "JSON editor");
              if (applied) {
                setDraftState(null);
              }
            }}
          >
            {isDirty ? "Apply Edits" : "Validate & Apply"}
          </button>
          <button type="button" className="studio-btn-secondary" onClick={handleCopyJson}>
            {copiedJson ? "Copied" : "Copy JSON"}
          </button>
          <button
            type="button"
            className="studio-btn-secondary"
            onClick={() => {
              onDownloadJson(jsonExportMode);
            }}
          >
            Save .json
          </button>
          <button type="button" className="studio-btn-secondary" onClick={onTriggerFileImport}>
            Import .json
          </button>
        </div>

        {importStatus !== undefined ? (
          <div
            role={importStatus.kind === "error" ? "alert" : "status"}
            className={
              importStatus.kind === "error"
                ? "studio-status-banner error"
                : "studio-status-banner success"
            }
          >
            <div>{importStatus.message}</div>
            {importStatus.issues !== undefined && importStatus.issues.length > 1 ? (
              <ul className="studio-issue-list">
                {importStatus.issues.slice(0, 6).map((issue) => (
                  <li key={`${issue.path}-${issue.message}`}>
                    <code>{issue.path.length > 0 ? issue.path : "/"}</code>: {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <label className="studio-sr-only" htmlFor="studio-json-editor">
          Voloux JSON configuration editor
        </label>
        <textarea
          id="studio-json-editor"
          className="studio-code-textarea"
          rows={13}
          spellCheck={false}
          value={activeJsonText}
          onChange={(event) => {
            setDraftState({ base: formattedJson, value: event.target.value });
          }}
        />
        <p className="studio-helper-note">
          Drop any <code>voloux.config.json</code> file onto this sidebar or edit above and click{" "}
          <strong>Apply Edits</strong>. Active preset: <code>{config.preset}</code>.
        </p>
      </section>

      <section className="studio-section-block">
        <div className="studio-section-title-row">
          <h3 className="studio-group-heading">Semantic Tonal Ramps</h3>
          <fieldset className="studio-segmented-mini" aria-label="Ramp color scheme">
            <button
              type="button"
              className={rampScheme === "light" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setRampScheme("light");
              }}
            >
              Light
            </button>
            <button
              type="button"
              className={rampScheme === "dark" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setRampScheme("dark");
              }}
            >
              Dark
            </button>
          </fieldset>
        </div>
        <div className="studio-ramp-list">
          {SEMANTIC_TONES.map((tone) => {
            const ramp = activeRampTokens.ramps[tone];
            return (
              <div key={tone} className="studio-ramp-row">
                <span className="studio-ramp-label">{tone}</span>
                <div className="studio-ramp-cells">
                  {RAMP_STEPS.map((stepKey, idx) => (
                    <div
                      key={stepKey}
                      className="studio-ramp-cell"
                      title={`${tone}-${idx + 1}: ${ramp[stepKey]}`}
                      style={{ backgroundColor: ramp[stepKey] }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="studio-section-block">
        <div className="studio-section-title-row">
          <h3 className="studio-group-heading">Compiled CSS</h3>
          <fieldset className="studio-segmented-mini" aria-label="CSS export target">
            <button
              type="button"
              className={cssExportMode === "web" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setCssExportMode("web");
              }}
            >
              Web CSS
            </button>
            <button
              type="button"
              className={cssExportMode === "tailwind" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                setCssExportMode("tailwind");
              }}
            >
              Tailwind
            </button>
          </fieldset>
        </div>
        <div className="studio-button-bar">
          <button type="button" className="studio-btn-secondary" onClick={handleCopyCss}>
            {copiedCss ? "Copied CSS" : "Copy Compiled CSS"}
          </button>
        </div>
        <label className="studio-sr-only" htmlFor="studio-css-preview">
          Compiled Voloux CSS tokens
        </label>
        <textarea
          id="studio-css-preview"
          className="studio-code-textarea"
          rows={7}
          readOnly
          value={compiledCss}
        />
      </section>

      <section className="studio-section-block">
        <div className="studio-section-title-row">
          <h3 className="studio-group-heading">
            Contrast Audit ({auditEntries.length - failedAuditCount}/{auditEntries.length})
          </h3>
          <fieldset className="studio-segmented-mini" aria-label="Contrast audit filter">
            {(["all", "light", "dark", "failed"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={auditFilter === option ? "studio-seg-btn active" : "studio-seg-btn"}
                onClick={() => {
                  setAuditFilter(option);
                }}
              >
                {option}
              </button>
            ))}
          </fieldset>
        </div>
        <div className="studio-audit-table-wrap">
          <table className="studio-audit-table">
            <thead>
              <tr>
                <th scope="col">Scheme</th>
                <th scope="col">Pair</th>
                <th scope="col">WCAG</th>
                <th scope="col">APCA</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredAudit.map((entry) => (
                <tr key={`${entry.scheme}-${entry.pair}`}>
                  <td>{entry.scheme}</td>
                  <td
                    aria-label={`${entry.pair}: foreground ${entry.foreground} on background ${entry.background}`}
                  >
                    <span className="studio-audit-pair">
                      <span
                        className="studio-swatch-dot"
                        style={{ backgroundColor: entry.foreground }}
                        title={`FG ${entry.foreground}`}
                      />
                      <span
                        className="studio-swatch-dot"
                        style={{ backgroundColor: entry.background }}
                        title={`BG ${entry.background}`}
                      />
                      <span>{entry.pair}</span>
                    </span>
                  </td>
                  <td>{entry.wcagRatio.toFixed(2)}</td>
                  <td>{Math.round(entry.apcaLc)}</td>
                  <td>
                    <span
                      className={entry.passed ? "studio-audit-pill pass" : "studio-audit-pill fail"}
                    >
                      {entry.passed ? "Pass" : "Fail"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
