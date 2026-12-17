import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { SystemClock } from "../../contracts/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { C2paCredential } from "../types/c2pa_credential.js";

export class C2paProvenanceService {
  readonly #signingKey: Buffer;
  readonly #clock: ClockPort;
  readonly #defaultDisclosure: string;
  #claimSeq = 0;

  constructor(options?: {
    readonly signingKey?: string | Buffer;
    readonly clock?: ClockPort;
    readonly defaultDisclosure?: string;
  }) {
    if (options?.signingKey === undefined) {
      this.#signingKey = randomBytes(32);
    } else if (Buffer.isBuffer(options.signingKey)) {
      this.#signingKey = options.signingKey;
    } else {
      this.#signingKey = Buffer.from(options.signingKey, "utf8");
    }
    this.#clock = options?.clock ?? new SystemClock();
    this.#defaultDisclosure =
      options?.defaultDisclosure ??
      "AI Interaction Notice (EU AI Act Art. 50): You are interacting with an automated AI agent.";
  }

  createDisclosureNotice(agentName: string, customNotice?: string): string {
    return customNotice ?? `${this.#defaultDisclosure} [Agent: ${agentName}]`;
  }

  signArtifact(input: {
    readonly content: string | Uint8Array;
    readonly agentNhi: string;
    readonly modelSnapshot: string;
    readonly mediaType: "text" | "image" | "audio" | "video";
    readonly disclosureNotice?: string;
  }): C2paCredential {
    this.#claimSeq += 1;
    const claimId = `c2pa_${String(this.#claimSeq).padStart(6, "0")}`;
    const contentSha256 = createHash("sha256").update(input.content).digest("hex");
    const unsigned = {
      claimId,
      contentSha256,
      agentNhi: input.agentNhi,
      modelSnapshot: input.modelSnapshot,
      mediaType: input.mediaType,
      disclosureNotice: input.disclosureNotice ?? this.#defaultDisclosure,
      timestampIso: this.#clock.nowIso(),
    };
    const signature = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    return { ...unsigned, signature };
  }

  verifyCredential(credential: C2paCredential, content: string | Uint8Array): boolean {
    const contentSha256 = createHash("sha256").update(content).digest("hex");
    if (contentSha256 !== credential.contentSha256) {
      return false;
    }
    const unsigned = {
      claimId: credential.claimId,
      contentSha256: credential.contentSha256,
      agentNhi: credential.agentNhi,
      modelSnapshot: credential.modelSnapshot,
      mediaType: credential.mediaType,
      disclosureNotice: credential.disclosureNotice,
      timestampIso: credential.timestampIso,
    };
    const expected = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    const sigBuf = Buffer.from(credential.signature, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  }
}
