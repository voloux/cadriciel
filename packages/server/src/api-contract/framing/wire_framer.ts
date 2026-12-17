import { CborCodec } from "./cbor_codec.js";

import type { CborEncodeOptions } from "../types/cbor_encode_options.js";
import type { ContractDef } from "../types/contract_def.js";
import type { WireDeserializeOptions } from "../types/wire_deserialize_options.js";
import type { WireEncoding } from "../types/wire_encoding.js";

export class WireFramer {
  static readonly #defaultMaxBodyBytes = 16_777_216;
  static readonly #defaultMinCompressBytes = 512;
  static readonly #textEncoder = new TextEncoder();
  static readonly #textDecoder = new TextDecoder("utf-8", { fatal: true });
  static readonly #qValueRegex = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;
  static readonly #tokenRegex = /^[!#$%&'*+\-.^_`|~0-9a-z]+$/;
  static readonly #mediaTypeRegex =
    /^([!#$%&'*+\-.^_`|~0-9a-z]+|\*)\/([!#$%&'*+\-.^_`|~0-9a-z]+|\*)$/;
  static readonly #forbiddenJsonKeys = new Set(["__proto__", "constructor", "prototype"]);
  static readonly #supportedMediaCandidates: ReadonlyArray<{
    readonly encoding: WireEncoding;
    readonly type: string;
    readonly subtype: string;
    readonly priority: number;
  }> = [
    { encoding: "json", type: "application", subtype: "json", priority: 0 },
    { encoding: "cbor", type: "application", subtype: "cbor", priority: 1 },
    { encoding: "protobuf", type: "application", subtype: "x-protobuf+json", priority: 2 },
    { encoding: "protobuf", type: "application", subtype: "x-protobuf", priority: 3 },
    { encoding: "protobuf", type: "application", subtype: "protobuf", priority: 4 },
  ];

  static negotiateEncoding(acceptHeader?: string): WireEncoding {
    if (acceptHeader === undefined || acceptHeader.trim().length === 0) {
      return "json";
    }

    const ranges: Array<{
      readonly type: string;
      readonly subtype: string;
      readonly q: number;
      readonly order: number;
    }> = [];

    const segments = acceptHeader.split(",");
    for (let idx = 0; idx < segments.length; idx += 1) {
      const segment = segments[idx]?.trim();
      if (segment === undefined || segment.length === 0) {
        continue;
      }
      const parts = segment.split(";");
      const mediaToken = parts[0]?.trim().toLowerCase() ?? "";
      const mediaMatch = WireFramer.#mediaTypeRegex.exec(mediaToken);
      if (mediaMatch === null) {
        continue;
      }
      const type = mediaMatch[1];
      const subtype = mediaMatch[2];
      if (type === undefined || subtype === undefined || (type === "*" && subtype !== "*")) {
        continue;
      }

      const q = WireFramer.#parseQualityParam(parts.slice(1));
      if (q === undefined) {
        continue;
      }
      ranges.push({ type, subtype, q, order: idx });
    }

    if (ranges.length === 0) {
      return "json";
    }

    let best:
      | {
          readonly encoding: WireEncoding;
          readonly q: number;
          readonly specificity: number;
          readonly order: number;
          readonly priority: number;
        }
      | undefined;

    for (const candidate of WireFramer.#supportedMediaCandidates) {
      let matched:
        | { readonly q: number; readonly specificity: number; readonly order: number }
        | undefined;

      for (const range of ranges) {
        let specificity: number;
        if (range.type === candidate.type && range.subtype === candidate.subtype) {
          specificity = 3;
        } else if (range.type === candidate.type && range.subtype === "*") {
          specificity = 2;
        } else if (range.type === "*" && range.subtype === "*") {
          specificity = 1;
        } else {
          continue;
        }

        if (
          matched === undefined ||
          specificity > matched.specificity ||
          (specificity === matched.specificity && range.q > matched.q) ||
          (specificity === matched.specificity &&
            range.q === matched.q &&
            range.order < matched.order)
        ) {
          matched = { q: range.q, specificity, order: range.order };
        }
      }

      if (matched === undefined || matched.q <= 0) {
        continue;
      }

      if (
        best === undefined ||
        matched.q > best.q ||
        (matched.q === best.q && matched.specificity > best.specificity) ||
        (matched.q === best.q &&
          matched.specificity === best.specificity &&
          matched.order < best.order) ||
        (matched.q === best.q &&
          matched.specificity === best.specificity &&
          matched.order === best.order &&
          candidate.priority < best.priority)
      ) {
        best = {
          encoding: candidate.encoding,
          q: matched.q,
          specificity: matched.specificity,
          order: matched.order,
          priority: candidate.priority,
        };
      }
    }

    return best?.encoding ?? "json";
  }

  static serialize(
    payload: unknown,
    encoding: WireEncoding,
    options?: CborEncodeOptions,
  ): { readonly contentType: string; readonly bytes: Uint8Array } {
    if (encoding === "cbor") {
      return { contentType: "application/cbor", bytes: CborCodec.encode(payload, options) };
    }
    const contentType =
      encoding === "protobuf" ? "application/x-protobuf+json" : "application/json; charset=utf-8";
    if (payload === undefined) {
      return { contentType, bytes: new Uint8Array(0) };
    }
    const text: unknown = JSON.stringify(payload);
    if (typeof text !== "string") {
      throw new TypeError(`Cannot serialize value of type "${typeof payload}" to JSON.`);
    }
    return { contentType, bytes: WireFramer.#textEncoder.encode(text) };
  }

  static deserialize(
    bytes: Uint8Array,
    contentType?: string,
    options?: WireDeserializeOptions,
  ): unknown {
    const maxBodyBytes = options?.maxBodyBytes ?? WireFramer.#defaultMaxBodyBytes;
    if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 0) {
      throw new RangeError('WireFramer option "maxBodyBytes" must be a non-negative safe integer.');
    }
    if (bytes.byteLength > maxBodyBytes) {
      throw new RangeError(
        `Wire payload size ${bytes.byteLength} exceeds maxBodyBytes ${maxBodyBytes}.`,
      );
    }
    if (bytes.byteLength === 0) {
      return undefined;
    }

    const baseMime =
      (contentType ?? "application/json").split(";", 1)[0]?.trim().toLowerCase() ??
      "application/json";
    if (baseMime === "application/cbor") {
      const cborMaxBytes = Math.min(maxBodyBytes, options?.cbor?.maxBytes ?? maxBodyBytes);
      return CborCodec.decode(bytes, { ...options?.cbor, maxBytes: cborMaxBytes });
    }

    const text = WireFramer.#textDecoder.decode(bytes);
    return JSON.parse(text, (key, value: unknown) =>
      WireFramer.#forbiddenJsonKeys.has(key) ? undefined : value,
    );
  }

  static shouldCompress(input: {
    readonly contract: ContractDef;
    readonly isAuthenticated: boolean;
    readonly payloadByteLength: number;
    readonly acceptEncoding?: string;
    readonly minCompressBytes?: number;
    readonly hasCookie?: boolean;
    readonly compressAuthenticatedByDefault?: boolean;
  }): "br" | "gzip" | "identity" {
    if (input.contract.compression?.enabled === false) {
      return "identity";
    }

    const isSensitiveSession = input.isAuthenticated || input.hasCookie === true;
    if (isSensitiveSession) {
      if (input.contract.compression?.containsDynamicSecrets === true) {
        return "identity";
      }
      const explicitlySafe =
        input.contract.compression?.enabled === true &&
        input.contract.compression.containsDynamicSecrets === false;
      if (!explicitlySafe && input.compressAuthenticatedByDefault !== true) {
        return "identity";
      }
    }

    const minCompressBytes = input.minCompressBytes ?? WireFramer.#defaultMinCompressBytes;
    if (
      !Number.isFinite(minCompressBytes) ||
      minCompressBytes < 0 ||
      !Number.isFinite(input.payloadByteLength) ||
      input.payloadByteLength < minCompressBytes ||
      input.acceptEncoding === undefined ||
      input.acceptEncoding.trim().length === 0
    ) {
      return "identity";
    }

    let explicitBr: number | undefined;
    let explicitGzip: number | undefined;
    let wildcardQ: number | undefined;

    for (const rawEntry of input.acceptEncoding.split(",")) {
      const entry = rawEntry.trim();
      if (entry.length === 0) {
        continue;
      }
      const parts = entry.split(";");
      const rawCoding = parts[0]?.trim().toLowerCase() ?? "";
      if (rawCoding !== "*" && !WireFramer.#tokenRegex.test(rawCoding)) {
        continue;
      }
      const q = WireFramer.#parseQualityParam(parts.slice(1));
      if (q === undefined) {
        continue;
      }

      if (rawCoding === "br") {
        explicitBr = explicitBr === undefined ? q : Math.max(explicitBr, q);
      } else if (rawCoding === "gzip" || rawCoding === "x-gzip") {
        explicitGzip = explicitGzip === undefined ? q : Math.max(explicitGzip, q);
      } else if (rawCoding === "*") {
        wildcardQ = wildcardQ === undefined ? q : Math.max(wildcardQ, q);
      }
    }

    const brQ = explicitBr ?? wildcardQ ?? 0;
    const gzipQ = explicitGzip ?? wildcardQ ?? 0;
    if (brQ <= 0 && gzipQ <= 0) {
      return "identity";
    }
    return brQ >= gzipQ ? "br" : "gzip";
  }

  static #parseQualityParam(params: readonly string[]): number | undefined {
    let q: number | undefined;
    for (const rawParam of params) {
      const param = rawParam.trim();
      if (param.length === 0) {
        continue;
      }
      const eqIdx = param.indexOf("=");
      if (eqIdx <= 0) {
        continue;
      }
      const key = param.slice(0, eqIdx).trim().toLowerCase();
      if (key !== "q") {
        continue;
      }
      const value = param.slice(eqIdx + 1).trim();
      if (!WireFramer.#qValueRegex.test(value)) {
        return undefined;
      }
      q = Number(value);
    }
    return q ?? 1;
  }
}
