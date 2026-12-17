import type { CitedChunk } from "../../contracts/index.js";
import type { CitationVerificationReport } from "../types/citation_verification_report.js";

export class InlineCitationVerifier {
  static verify(
    responseText: string,
    retrievedChunks: readonly CitedChunk[],
  ): CitationVerificationReport {
    const citedMatches = [...responseText.matchAll(/\[cite:([^\]]+)\]/g)];
    const citedChunkIds = [
      ...new Set(citedMatches.map((match) => match[1] ?? "").filter((id) => id.length > 0)),
    ];
    const retrievedMap = new Map(retrievedChunks.map((chunk) => [chunk.chunkId, chunk]));

    const verifiedChunkIds: string[] = [];
    const unsupportedChunkIds: string[] = [];

    for (const chunkId of citedChunkIds) {
      if (retrievedMap.has(chunkId)) {
        verifiedChunkIds.push(chunkId);
      } else {
        unsupportedChunkIds.push(chunkId);
      }
    }

    let groundednessScore: number;
    if (citedChunkIds.length === 0) {
      groundednessScore = retrievedChunks.length === 0 ? 1 : 0;
    } else {
      groundednessScore = verifiedChunkIds.length / citedChunkIds.length;
    }

    return {
      valid:
        unsupportedChunkIds.length === 0 &&
        (retrievedChunks.length === 0 || verifiedChunkIds.length > 0),
      citedChunkIds,
      verifiedChunkIds,
      unsupportedChunkIds,
      groundednessScore: Number(groundednessScore.toFixed(4)),
    };
  }
}
