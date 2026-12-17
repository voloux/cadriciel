import { CborCodec } from "./cbor_codec.js";

import type { ContractDef } from "../types/contract_def.js";
import type { WireEncoding } from "../types/wire_encoding.js";

export class WireFramer {
  static negotiateEncoding(acceptHeader?: string): WireEncoding {
    if (acceptHeader === undefined) {
      return "json";
    }
    const lower = acceptHeader.toLowerCase();
    if (lower.includes("application/cbor")) {
      return "cbor";
    }
    if (lower.includes("application/x-protobuf") || lower.includes("application/protobuf")) {
      return "protobuf";
    }
    return "json";
  }

  static serialize(
    payload: unknown,
    encoding: WireEncoding,
  ): { readonly contentType: string; readonly bytes: Uint8Array } {
    if (encoding === "cbor") {
      return { contentType: "application/cbor", bytes: CborCodec.encode(payload) };
    }
    const text = JSON.stringify(payload);
    return {
      contentType:
        encoding === "protobuf" ? "application/x-protobuf+json" : "application/json; charset=utf-8",
      bytes: new TextEncoder().encode(text),
    };
  }

  static deserialize(bytes: Uint8Array, contentType?: string): unknown {
    if (bytes.byteLength === 0) {
      return undefined;
    }
    const lower = (contentType ?? "application/json").toLowerCase();
    if (lower.includes("application/cbor")) {
      return CborCodec.decode(bytes);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  static shouldCompress(input: {
    readonly contract: ContractDef;
    readonly isAuthenticated: boolean;
    readonly payloadByteLength: number;
    readonly acceptEncoding?: string;
  }): "br" | "gzip" | "identity" {
    if (input.contract.compression?.enabled === false) {
      return "identity";
    }
    if (input.isAuthenticated && input.contract.compression?.containsDynamicSecrets === true) {
      return "identity";
    }
    if (input.payloadByteLength < 512 || input.acceptEncoding === undefined) {
      return "identity";
    }
    const lower = input.acceptEncoding.toLowerCase();
    if (lower.includes("br")) {
      return "br";
    }
    if (lower.includes("gzip")) {
      return "gzip";
    }
    return "identity";
  }
}
