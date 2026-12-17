import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { HitlApprovalTicket } from "../types/hitl_approval_ticket.js";
import type { HitlSignedDecision } from "../types/hitl_signed_decision.js";

export class HitlApprovalManager {
  readonly #tickets = new Map<string, HitlApprovalTicket>();
  readonly #decisions = new Map<string, HitlSignedDecision>();
  readonly #signingKey: Buffer;
  readonly #clock: ClockPort;
  #seq = 0;

  constructor(options?: { readonly signingKey?: string | Buffer; readonly clock?: ClockPort }) {
    if (options?.signingKey === undefined) {
      this.#signingKey = randomBytes(32);
    } else if (Buffer.isBuffer(options.signingKey)) {
      this.#signingKey = options.signingKey;
    } else {
      this.#signingKey = Buffer.from(options.signingKey, "utf8");
    }
    this.#clock = options?.clock ?? new SystemClock();
  }

  createTicket(input: {
    readonly runId: string;
    readonly tenantId: string;
    readonly stepIndex: number;
    readonly callId: string;
    readonly toolId: string;
    readonly rawArguments: Readonly<Record<string, unknown>>;
    readonly impactSummary: string;
    readonly sandboxSnapshotId?: string;
  }): HitlApprovalTicket {
    this.#seq += 1;
    const ticketId = `hitl_${String(this.#seq).padStart(6, "0")}`;
    const ticket: HitlApprovalTicket = {
      ticketId,
      runId: input.runId,
      tenantId: input.tenantId,
      stepIndex: input.stepIndex,
      callId: input.callId,
      toolId: input.toolId,
      rawArguments: structuredClone(input.rawArguments),
      impactSummary: input.impactSummary,
      ...(input.sandboxSnapshotId !== undefined
        ? { sandboxSnapshotId: input.sandboxSnapshotId }
        : {}),
      status: "pending",
      createdAtMs: this.#clock.nowMs(),
    };
    this.#tickets.set(ticketId, ticket);
    return ticket;
  }

  signDecision(input: {
    readonly ticketId: string;
    readonly approverUserId: string;
    readonly decision: "approved" | "edited" | "rejected";
    readonly editedArguments?: Readonly<Record<string, unknown>>;
    readonly reason?: string;
  }): HitlSignedDecision {
    const unsigned = {
      ticketId: input.ticketId,
      approverUserId: input.approverUserId,
      decision: input.decision,
      ...(input.editedArguments !== undefined ? { editedArguments: input.editedArguments } : {}),
      ...(input.reason !== undefined ? { reason: input.reason } : {}),
      decidedAtMs: this.#clock.nowMs(),
    };
    const signature = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    return { ...unsigned, signature };
  }

  submitSignedDecision(signed: HitlSignedDecision): Result<HitlApprovalTicket, AgentPlatformError> {
    const ticket = this.#tickets.get(signed.ticketId);
    if (ticket === undefined) {
      return err(createAgentError("NOT_FOUND", `HITL ticket "${signed.ticketId}" not found.`));
    }
    const unsigned = {
      ticketId: signed.ticketId,
      approverUserId: signed.approverUserId,
      decision: signed.decision,
      ...(signed.editedArguments !== undefined ? { editedArguments: signed.editedArguments } : {}),
      ...(signed.reason !== undefined ? { reason: signed.reason } : {}),
      decidedAtMs: signed.decidedAtMs,
    };
    const expected = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    const sigBuf = Buffer.from(signed.signature, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `HITL decision signature verification failed for ticket "${signed.ticketId}".`,
        ),
      );
    }

    const updated: HitlApprovalTicket = {
      ...ticket,
      status: signed.decision,
      ...(signed.editedArguments !== undefined
        ? { rawArguments: structuredClone(signed.editedArguments) }
        : {}),
    };
    this.#tickets.set(signed.ticketId, updated);
    this.#decisions.set(signed.ticketId, signed);
    return ok(updated);
  }

  getTicket(ticketId: string): HitlApprovalTicket | undefined {
    return this.#tickets.get(ticketId);
  }

  getDecision(ticketId: string): HitlSignedDecision | undefined {
    return this.#decisions.get(ticketId);
  }
}
