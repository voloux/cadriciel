import * as nodeCrypto from "node:crypto";
import { versions } from "node:process";

import type { KeyObject } from "node:crypto";

import type { PqcRuntimeReport } from "../types/pqc_runtime_report.js";

export class PqcRuntimeInspector {
  static readonly #HYBRID_PQC_GROUPS = new Set<string>([
    "X25519MLKEM768",
    "SecP256r1MLKEM768",
    "SecP384r1MLKEM1024",
  ]);
  static #cachedReport: PqcRuntimeReport | undefined;

  static inspect(options?: { readonly refresh?: boolean | undefined }): PqcRuntimeReport {
    if (options?.refresh !== true && PqcRuntimeInspector.#cachedReport !== undefined) {
      return PqcRuntimeInspector.#cachedReport;
    }

    const nodeVersion = versions.node;
    const opensslVersion = versions.openssl;
    const [nodeMajor, nodeMinor] = PqcRuntimeInspector.#parseMajorMinor(nodeVersion);
    const [sslMajor, sslMinor] = PqcRuntimeInspector.#parseMajorMinor(opensslVersion);

    const meetsNode24Floor = nodeMajor > 24 || (nodeMajor === 24 && nodeMinor >= 7);
    const meetsNode22ShimFloor = nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 20);
    const meetsOpenSslFloor = sslMajor > 3 || (sslMajor === 3 && sslMinor >= 5);

    const nativeMlKem768 = PqcRuntimeInspector.#probeMlKem768();
    const nativeMlDsa65 = PqcRuntimeInspector.#probeKeyType("ml-dsa-65");
    const nativeSlhDsa = PqcRuntimeInspector.#probeKeyType("slh-dsa-sha2-128s");
    const hybridTlsSupported = meetsOpenSslFloor;
    const shimRequired = !nativeMlKem768 || !nativeMlDsa65 || !nativeSlhDsa;

    const report: PqcRuntimeReport = Object.freeze({
      nodeVersion,
      opensslVersion,
      meetsNode24Floor,
      meetsNode22ShimFloor,
      meetsOpenSslFloor,
      nativeMlKem768,
      nativeMlDsa65,
      nativeSlhDsa,
      hybridTlsSupported,
      shimRequired,
    });
    PqcRuntimeInspector.#cachedReport = report;
    return report;
  }

  static validateTlsPolicy(
    tls: {
      readonly minVersion?: string;
      readonly keyExchangeGroups?: readonly string[];
      readonly ecdhCurve?: string;
    },
    options?: { readonly requireExplicitMinVersion?: boolean | undefined },
  ): readonly string[] {
    const errors: string[] = [];
    if (options?.requireExplicitMinVersion === true && tls.minVersion === undefined) {
      errors.push('TLS minimum version must be explicitly set to "TLSv1.3".');
    } else if (tls.minVersion !== undefined && tls.minVersion !== "TLSv1.3") {
      errors.push(`TLS minimum version must be "TLSv1.3" (received "${tls.minVersion}").`);
    }
    if (tls.ecdhCurve !== undefined && tls.ecdhCurve.length > 0) {
      errors.push(
        `Legacy classical-only ecdhCurve override ("${tls.ecdhCurve}") is forbidden because it silently disables hybrid post-quantum key exchange.`,
      );
    }
    if (tls.keyExchangeGroups !== undefined) {
      const firstGroup = tls.keyExchangeGroups[0];
      if (firstGroup === undefined || !PqcRuntimeInspector.#HYBRID_PQC_GROUPS.has(firstGroup)) {
        errors.push(
          "TLS keyExchangeGroups must prefer RFC 10024 hybrid key agreement first (X25519MLKEM768, SecP256r1MLKEM768, or SecP384r1MLKEM1024).",
        );
      }
    }
    return errors;
  }

  static #parseMajorMinor(versionString: string): readonly [number, number] {
    const parts = versionString.replace(/^v/, "").split(".");
    const major = Number.parseInt(parts[0] ?? "0", 10);
    const minor = Number.parseInt(parts[1] ?? "0", 10);
    return [Number.isFinite(major) ? major : 0, Number.isFinite(minor) ? minor : 0];
  }

  static #isEncapsulateFn(
    fn: unknown,
  ): fn is (key: KeyObject) => { readonly sharedKey: Buffer; readonly ciphertext: Buffer } {
    return typeof fn === "function";
  }

  static #probeMlKem768(): boolean {
    try {
      const encFn: unknown = Reflect.get(nodeCrypto, "encapsulate");
      if (!PqcRuntimeInspector.#isEncapsulateFn(encFn)) {
        return false;
      }
      const pair = nodeCrypto.generateKeyPairSync("ml-kem-768");
      const encapsulated = encFn(pair.publicKey);
      return encapsulated.sharedKey.length > 0 && encapsulated.ciphertext.length > 0;
    } catch {
      return false;
    }
  }

  static #probeKeyType(keyType: "ml-dsa-65" | "slh-dsa-sha2-128s"): boolean {
    try {
      const pair =
        keyType === "ml-dsa-65"
          ? nodeCrypto.generateKeyPairSync("ml-dsa-65")
          : nodeCrypto.generateKeyPairSync("slh-dsa-sha2-128s");
      return pair.publicKey.asymmetricKeyType === keyType;
    } catch {
      return false;
    }
  }
}
