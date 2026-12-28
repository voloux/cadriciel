/**
 * Development-only ergonomic linter and diagnostic emitter. All diagnostics are suppressed in
 * production environments (`NODE_ENV === "production"`) and deduplicated so repeated renders never
 * flood the console.
 */
export class DevDiagnosticsController {
  static readonly #MAX_EMITTED = 128;
  static readonly #emitted = new Set<string>();
  static #enabled = true;
  static #enabledByConfig = true;

  static isDev(): boolean {
    if (!DevDiagnosticsController.#enabled || !DevDiagnosticsController.#enabledByConfig) {
      return false;
    }
    const proc: unknown = Reflect.get(globalThis, "process");
    if (typeof proc === "object" && proc !== null) {
      const env: unknown = Reflect.get(proc, "env");
      if (typeof env === "object" && env !== null) {
        if (Reflect.get(env, "NODE_ENV") === "production") {
          return false;
        }
      }
    }
    return true;
  }

  static setEnabled(enabled: boolean): void {
    DevDiagnosticsController.#enabled = enabled;
  }

  /** Applies `interaction.diagnostics`. An application that called `setEnabled(false)` stays quiet. */
  static applyConfig(enabled: boolean): void {
    DevDiagnosticsController.#enabledByConfig = enabled;
  }

  static resetForTests(): void {
    DevDiagnosticsController.#emitted.clear();
    DevDiagnosticsController.#enabled = true;
    DevDiagnosticsController.#enabledByConfig = true;
  }

  static warnControlledSwitch(
    component: string,
    propName: string,
    wasControlled: boolean,
    isControlled: boolean,
  ): void {
    if (wasControlled === isControlled || !DevDiagnosticsController.isDev()) {
      return;
    }
    const fromMode = wasControlled ? "controlled" : "uncontrolled";
    const toMode = isControlled ? "controlled" : "uncontrolled";
    DevDiagnosticsController.#emitOnce(
      `controlled:${component}:${propName}:${fromMode}->${toMode}`,
      `[voloux/dev] <${component}> switched "${propName}" from ${fromMode} to ${toMode} mid-lifecycle. Keep "${propName}" consistently defined or undefined for the lifetime of the component.`,
    );
  }

  static warnMissingAccessibleName(component: string, detail: string): void {
    if (!DevDiagnosticsController.isDev()) {
      return;
    }
    DevDiagnosticsController.#emitOnce(
      `a11y-name:${component}:${detail}`,
      `[voloux/dev] <${component}> is missing an accessible name (${detail}). Provide visible text, ariaLabel, or ariaLabelledBy.`,
    );
  }

  static warnNestedInteractive(parent: string, childTag: string): void {
    if (!DevDiagnosticsController.isDev()) {
      return;
    }
    DevDiagnosticsController.#emitOnce(
      `nested-interactive:${parent}:${childTag}`,
      `[voloux/dev] Nested interactive element <${childTag}> detected inside <${parent}>. Avoid nesting interactive controls or delegate activation cleanly.`,
    );
  }

  static warnUnstableVirtualRenderer(component: string, propName: string): void {
    if (!DevDiagnosticsController.isDev()) {
      return;
    }
    DevDiagnosticsController.#emitOnce(
      `virtual-renderer:${component}:${propName}`,
      `[voloux/dev] <${component}> received a new "${propName}" function identity across consecutive virtualized scroll updates. Memoize "${propName}" with useCallback to avoid redundant row rerenders.`,
    );
  }

  static warnContradictoryProps(component: string, detail: string): void {
    if (!DevDiagnosticsController.isDev()) {
      return;
    }
    DevDiagnosticsController.#emitOnce(
      `contradictory:${component}:${detail}`,
      `[voloux/dev] <${component}> received contradictory props: ${detail}.`,
    );
  }

  static warnBlockedUrl(component: string, rawUrl: string): void {
    if (!DevDiagnosticsController.isDev()) {
      return;
    }
    DevDiagnosticsController.#emitOnce(
      `blocked-url:${component}:${rawUrl}`,
      `[voloux/dev] <${component}> blocked an unsafe URL scheme: ${JSON.stringify(rawUrl)}.`,
    );
  }

  static #emitOnce(key: string, message: string): void {
    if (DevDiagnosticsController.#emitted.has(key)) {
      return;
    }
    if (DevDiagnosticsController.#emitted.size >= DevDiagnosticsController.#MAX_EMITTED) {
      DevDiagnosticsController.#emitted.clear();
    }
    DevDiagnosticsController.#emitted.add(key);
    console.warn(message);
  }
}
