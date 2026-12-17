import { createHash } from "node:crypto";

import type { CanonicalContentPart, CanonicalMessage } from "../../contracts/index.js";
import type { CompactionResult } from "../types/compaction_result.js";

export class WorkingMemoryManager {
  readonly #scratchpad = new Map<
    string,
    { readonly tenantId: string; readonly userId?: string; readonly payload: string }
  >();

  compact(input: {
    readonly tenantId: string;
    readonly userId?: string;
    readonly messages: readonly CanonicalMessage[];
    readonly compactionThresholdTokens: number;
    readonly externalizeToolOutputsAboveBytes: number;
    readonly preservePrefixCache: boolean;
  }): CompactionResult {
    const tokensBefore = WorkingMemoryManager.estimateTokens(input.messages);
    const externalizedUris: string[] = [];

    const afterExternalize: CanonicalMessage[] = input.messages.map((message) => {
      if (message.role !== "tool") {
        return message;
      }
      const nextParts: CanonicalContentPart[] = message.content.map((part) => {
        if (part.type !== "tool_result") {
          return part;
        }
        const serialized = JSON.stringify(part.output ?? null);
        const bytes = Buffer.byteLength(serialized, "utf8");
        if (bytes > input.externalizeToolOutputsAboveBytes) {
          const digest = createHash("sha256").update(serialized).digest("hex");
          const uri = `scratchpad://sha256:${digest}`;
          this.#scratchpad.set(uri, {
            tenantId: input.tenantId,
            ...(input.userId !== undefined ? { userId: input.userId } : {}),
            payload: serialized,
          });
          externalizedUris.push(uri);
          return {
            ...part,
            output: { externalized: true, uri, bytes, preview: serialized.slice(0, 200) },
          };
        }
        return part;
      });
      return { ...message, content: nextParts };
    });

    const tokensAfterExternalize = WorkingMemoryManager.estimateTokens(afterExternalize);
    if (tokensAfterExternalize <= input.compactionThresholdTokens) {
      return {
        messages: afterExternalize,
        estimatedTokensBefore: tokensBefore,
        estimatedTokensAfter: tokensAfterExternalize,
        externalizedUris,
        compactedTurnCount: 0,
      };
    }

    const prefixMessages: CanonicalMessage[] = [];
    let bodyStart = 0;
    for (let idx = 0; idx < afterExternalize.length; idx += 1) {
      const msg = afterExternalize[idx];
      if (
        msg !== undefined &&
        (msg.role === "system" || (input.preservePrefixCache && msg.cacheBreakpoint === true))
      ) {
        prefixMessages.push(msg);
        bodyStart = idx + 1;
      } else {
        break;
      }
    }

    const body = afterExternalize.slice(bodyStart);
    const keepTailCount = Math.min(4, body.length);
    const superseded = body.slice(0, Math.max(0, body.length - keepTailCount));
    const tail = body.slice(Math.max(0, body.length - keepTailCount));

    if (superseded.length === 0) {
      return {
        messages: afterExternalize,
        estimatedTokensBefore: tokensBefore,
        estimatedTokensAfter: tokensAfterExternalize,
        externalizedUris,
        compactedTurnCount: 0,
      };
    }

    const summaryLines = superseded.map((msg, idx) => {
      const text = msg.content
        .map((part) => (part.type === "text" ? part.text.slice(0, 120) : `[${part.type}]`))
        .join(" ");
      return `Turn ${idx + 1} (${msg.role}): ${text}`;
    });

    const summaryMessage: CanonicalMessage = {
      role: "system",
      content: [
        {
          type: "text",
          text: `[Compacted context summary of ${superseded.length} earlier turns]\n${summaryLines.join("\n")}`,
        },
      ],
    };

    const compacted = [...prefixMessages, summaryMessage, ...tail];
    return {
      messages: compacted,
      estimatedTokensBefore: tokensBefore,
      estimatedTokensAfter: WorkingMemoryManager.estimateTokens(compacted),
      externalizedUris,
      compactedTurnCount: superseded.length,
    };
  }

  readScratchpad(uri: string, tenantId: string): string | null {
    const entry = this.#scratchpad.get(uri);
    if (entry === undefined || entry.tenantId !== tenantId) {
      return null;
    }
    return entry.payload;
  }

  eraseScratchpad(tenantId: string, userId?: string): number {
    let erased = 0;
    for (const [uri, entry] of this.#scratchpad.entries()) {
      if (entry.tenantId === tenantId && (userId === undefined || entry.userId === userId)) {
        this.#scratchpad.delete(uri);
        erased += 1;
      }
    }
    return erased;
  }

  static estimateTokens(messages: readonly CanonicalMessage[]): number {
    const totalChars = JSON.stringify(messages).length;
    return Math.ceil(totalChars / 4);
  }
}
