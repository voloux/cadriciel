"use client";

import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";

import { auditRampSteps } from "../constants/audit_ramp_steps.ts";
import { auditSemanticTones } from "../constants/audit_semantic_tones.ts";
import { ConfigJsonAuditPanelController } from "../controllers/config_json_audit_panel_controller.ts";

import type { ReactElement } from "react";

import type { ConfigJsonAuditPanelProps } from "../types/config_json_audit_panel_props.ts";
import type { ConfigJsonAuditPanelState } from "../types/config_json_audit_panel_state.ts";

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
  const [state, controller] = useMvcController<
    ConfigJsonAuditPanelState,
    ConfigJsonAuditPanelController
  >(
    () =>
      new ConfigJsonAuditPanelController(resolvedConfig.color.scheme === "dark" ? "dark" : "light"),
  );

  const formattedJson = useMemo(
    () => onBuildExportJson(state.jsonExportMode),
    [state.jsonExportMode, onBuildExportJson],
  );
  const activeJsonText =
    state.draftState?.base === formattedJson ? state.draftState.value : formattedJson;
  const isDirty = state.draftState?.base === formattedJson;

  const compiledCss = useMemo(
    () => ConfigJsonAuditPanelController.compileCss(compiledTokens, state.cssExportMode),
    [compiledTokens, state.cssExportMode],
  );

  const filteredAudit = useMemo(
    () => ConfigJsonAuditPanelController.filterAuditEntries(auditEntries, state.auditFilter),
    [auditEntries, state.auditFilter],
  );

  const activeRampTokens = state.rampScheme === "dark" ? compiledTokens.dark : compiledTokens.light;

  return (
    <div className="studio-json-panel">
      <section className="studio-section-block">
        <div className="studio-section-title-row">
          <h3 className="studio-group-heading">Configuration JSON</h3>
          <fieldset className="studio-segmented-mini" aria-label="JSON export detail">
            <button
              type="button"
              className={
                state.jsonExportMode === "clean" ? "studio-seg-btn active" : "studio-seg-btn"
              }
              onClick={() => {
                controller.setJsonExportMode("clean");
              }}
            >
              Clean
            </button>
            <button
              type="button"
              className={
                state.jsonExportMode === "full" ? "studio-seg-btn active" : "studio-seg-btn"
              }
              onClick={() => {
                controller.setJsonExportMode("full");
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
                controller.clearDraft();
              }
            }}
          >
            {isDirty ? "Apply Edits" : "Validate & Apply"}
          </button>
          <button
            type="button"
            className="studio-btn-secondary"
            onClick={() => {
              controller.copyJson(activeJsonText);
            }}
          >
            {state.copiedJson ? "Copied" : "Copy JSON"}
          </button>
          <button
            type="button"
            className="studio-btn-secondary"
            onClick={() => {
              onDownloadJson(state.jsonExportMode);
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
            controller.setDraft(formattedJson, event.target.value);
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
              className={state.rampScheme === "light" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                controller.setRampScheme("light");
              }}
            >
              Light
            </button>
            <button
              type="button"
              className={state.rampScheme === "dark" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                controller.setRampScheme("dark");
              }}
            >
              Dark
            </button>
          </fieldset>
        </div>
        <div className="studio-ramp-list">
          {auditSemanticTones.map((tone) => {
            const ramp = activeRampTokens.ramps[tone];
            return (
              <div key={tone} className="studio-ramp-row">
                <span className="studio-ramp-label">{tone}</span>
                <div className="studio-ramp-cells">
                  {auditRampSteps.map((stepKey, idx) => (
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
              className={state.cssExportMode === "web" ? "studio-seg-btn active" : "studio-seg-btn"}
              onClick={() => {
                controller.setCssExportMode("web");
              }}
            >
              Web CSS
            </button>
            <button
              type="button"
              className={
                state.cssExportMode === "tailwind" ? "studio-seg-btn active" : "studio-seg-btn"
              }
              onClick={() => {
                controller.setCssExportMode("tailwind");
              }}
            >
              Tailwind
            </button>
          </fieldset>
        </div>
        <div className="studio-button-bar">
          <button
            type="button"
            className="studio-btn-secondary"
            onClick={() => {
              controller.copyCss(compiledCss);
            }}
          >
            {state.copiedCss ? "Copied CSS" : "Copy Compiled CSS"}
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
                className={
                  state.auditFilter === option ? "studio-seg-btn active" : "studio-seg-btn"
                }
                onClick={() => {
                  controller.setAuditFilter(option);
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
