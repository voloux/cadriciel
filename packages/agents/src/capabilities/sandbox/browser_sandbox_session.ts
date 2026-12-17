import { createHash, createHmac, randomBytes } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { BrowserActionRecord } from "../types/browser_action_record.js";
import type { SandboxManager } from "./sandbox_manager.js";

export class BrowserSandboxSession {
  readonly sessionId: string;
  readonly sandboxId: string;
  readonly traceId: string;
  readonly cdpPortInternalOnly: boolean;
  readonly #sandboxManager: SandboxManager;
  readonly #clock: ClockPort;
  readonly #takeoverSecret: Buffer;
  readonly #actions: BrowserActionRecord[] = [];
  readonly #encryptedAuthProfiles = new Map<string, string>();
  #humanTakeoverActive = false;
  #activeTakeoverToken: string | null = null;
  #currentUrl = "about:blank";

  constructor(options: {
    readonly sessionId: string;
    readonly sandboxId: string;
    readonly traceId: string;
    readonly sandboxManager: SandboxManager;
    readonly cdpPortInternalOnly?: boolean;
    readonly clock?: ClockPort;
  }) {
    this.sessionId = options.sessionId;
    this.sandboxId = options.sandboxId;
    this.traceId = options.traceId;
    this.cdpPortInternalOnly = options.cdpPortInternalOnly ?? true;
    this.#sandboxManager = options.sandboxManager;
    this.#clock = options.clock ?? new SystemClock();
    this.#takeoverSecret = randomBytes(32);
  }

  navigate(url: string): Result<BrowserActionRecord, AgentPlatformError> {
    if (this.#humanTakeoverActive) {
      return err(
        createAgentError(
          "CONFLICT",
          "Agent browser actions are paused while human takeover is active.",
        ),
      );
    }
    const egress = this.#sandboxManager.requestEgress({
      sandboxId: this.sandboxId,
      url,
      method: "GET",
    });
    if (!egress.ok) {
      return err(egress.error);
    }
    this.#currentUrl = url;
    return ok(this.#recordAction("navigate", url));
  }

  performAction(
    action: "click" | "type" | "screenshot",
    target: string,
  ): Result<BrowserActionRecord, AgentPlatformError> {
    if (this.#humanTakeoverActive) {
      return err(
        createAgentError(
          "CONFLICT",
          "Agent browser actions are paused while human takeover is active.",
        ),
      );
    }
    return ok(this.#recordAction(action, target));
  }

  requestHumanTakeover(reason: string): {
    readonly takeoverToken: string;
    readonly streamUrl: string;
  } {
    this.#humanTakeoverActive = true;
    const token = createHmac("sha256", this.#takeoverSecret)
      .update(`${this.sessionId}:${this.#clock.nowMs()}:${reason}`)
      .digest("hex");
    this.#activeTakeoverToken = token;
    this.#recordAction("takeover_start", reason);
    return {
      takeoverToken: token,
      streamUrl: `webrtc://sandbox-stream.internal/${this.sessionId}?mode=takeover`,
    };
  }

  releaseHumanTakeover(takeoverToken: string): Result<void, AgentPlatformError> {
    if (!this.#humanTakeoverActive || this.#activeTakeoverToken !== takeoverToken) {
      return err(
        createAgentError("PERMISSION_DENIED", "Invalid or inactive human takeover token."),
      );
    }
    this.#humanTakeoverActive = false;
    this.#activeTakeoverToken = null;
    this.#recordAction("takeover_end", this.#currentUrl);
    return ok(undefined);
  }

  storeEncryptedAuthProfile(tenantId: string, userId: string, serializedCookies: string): string {
    const profileKey = `${tenantId}:${userId}`;
    const encryptedDigest = createHmac("sha256", this.#takeoverSecret)
      .update(`${profileKey}:${serializedCookies}`)
      .digest("hex");
    this.#encryptedAuthProfiles.set(profileKey, encryptedDigest);
    return encryptedDigest;
  }

  getReadOnlyLiveStreamUrl(): string {
    return `webrtc://sandbox-stream.internal/${this.sessionId}?mode=readonly`;
  }

  getActionRecording(): readonly BrowserActionRecord[] {
    return [...this.#actions];
  }

  #recordAction(action: BrowserActionRecord["action"], target: string): BrowserActionRecord {
    const seq = this.#actions.length + 1;
    const entry: BrowserActionRecord = {
      seq,
      traceId: this.traceId,
      action,
      target,
      domSnapshotHash: createHash("sha256")
        .update(`${this.#currentUrl}:${action}:${target}:${seq}`)
        .digest("hex")
        .slice(0, 16),
      frameHash: createHash("sha256")
        .update(`frame:${this.sessionId}:${seq}`)
        .digest("hex")
        .slice(0, 16),
      timestampMs: this.#clock.nowMs(),
    };
    this.#actions.push(entry);
    return entry;
  }
}
