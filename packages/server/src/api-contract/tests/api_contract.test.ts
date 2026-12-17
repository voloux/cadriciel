import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CborCodec,
  ContractVersionRouter,
  defineContract,
  defineServiceCatalog,
  WireFramer,
} from "../../../dist/api-contract/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

void describe("api-contract", () => {
  void describe("CborCodec", () => {
    void it("round-trips scalars, -0, safe ints > 2^32, float64 special values, Uint8Array, undefined, UTF-8, and nested containers", () => {
      const payload = {
        zero: 0,
        posSmall: 23,
        pos1Byte: 200,
        pos2Byte: 50_000,
        pos4Byte: 3_000_000_000,
        posSafeBig: Number.MAX_SAFE_INTEGER,
        negSmall: -1,
        negLarge: -1_000_000,
        negSafeBig: Number.MIN_SAFE_INTEGER,
        floatVal: 12.375,
        posInf: Number.POSITIVE_INFINITY,
        negInf: Number.NEGATIVE_INFINITY,
        boolT: true,
        boolF: false,
        nil: null,
        undef: undefined,
        utf8: "héllo 世界 🚀",
        bytes: new Uint8Array([0, 127, 255]),
        list: [1, "two", { nested: true }],
      };

      const encoded = CborCodec.encode(payload);
      const decoded = CborCodec.decode(encoded);
      assert.deepEqual(decoded, payload);

      // -0 and NaN preserve exact IEEE 754 semantics
      const negZeroDecoded = CborCodec.decode(CborCodec.encode(-0));
      assert.equal(Object.is(negZeroDecoded, -0), true);

      const nanDecoded = CborCodec.decode(CborCodec.encode(Number.NaN));
      assert.equal(typeof nanDecoded === "number" && Number.isNaN(nanDecoded), true);
    });

    void it("decodes RFC 8949 uint64, negint64, float16, and float32 wire formats", () => {
      // uint64: 2^53 + 5 (exceeds MAX_SAFE_INTEGER)
      const uint64Buf = new Uint8Array(9);
      uint64Buf[0] = 27; // major 0, additional 27
      new DataView(uint64Buf.buffer).setBigUint64(1, 9_007_199_254_740_997n, false);
      assert.throws(() => CborCodec.decode(uint64Buf), RangeError);
      assert.equal(CborCodec.decode(uint64Buf, { allowBigInt: true }), 9_007_199_254_740_997n);

      // negint64: -1 - (2^53) = -9007199254740993n
      const negint64Buf = new Uint8Array(9);
      negint64Buf[0] = 32 + 27; // major 1, additional 27
      new DataView(negint64Buf.buffer).setBigUint64(1, 9_007_199_254_740_992n, false);
      assert.throws(() => CborCodec.decode(negint64Buf), RangeError);
      assert.equal(CborCodec.decode(negint64Buf, { allowBigInt: true }), -9_007_199_254_740_993n);

      // float16: 0xF9 0x3E 0x00 = 1.5; 0xF9 0x7C 0x00 = +Inf; 0xF9 0x7E 0x00 = NaN; 0xF9 0x00 0x01 = 2^-24
      assert.equal(CborCodec.decode(new Uint8Array([249, 62, 0])), 1.5);
      assert.equal(CborCodec.decode(new Uint8Array([249, 124, 0])), Number.POSITIVE_INFINITY);
      const halfNan = CborCodec.decode(new Uint8Array([249, 126, 0]));
      assert.equal(typeof halfNan === "number" && Number.isNaN(halfNan), true);
      assert.equal(CborCodec.decode(new Uint8Array([249, 0, 1])), 2 ** -24);

      // float32: 0xFA (250) + IEEE-754 big-endian -3.25
      const f32Buf = new Uint8Array(5);
      f32Buf[0] = 250;
      new DataView(f32Buf.buffer).setFloat32(1, -3.25, false);
      assert.equal(CborCodec.decode(f32Buf), -3.25);
    });

    void it("enforces security boundaries (subarray OOB, truncation, trailing bytes, depth, __proto__, UTF-8, circular/function)", () => {
      // Subarray DataView offset/length boundary protection (0xFF, 0xFF, 0x19, 0x01, 0x02, 0x99)
      const backing = new Uint8Array([255, 255, 25, 1, 2, 153]);
      const validSlice = backing.subarray(2, 5); // uint16 258
      assert.equal(CborCodec.decode(validSlice), 258);
      const truncatedSlice = backing.subarray(2, 4); // missing low byte, though backing[4] exists
      assert.throws(() => CborCodec.decode(truncatedSlice), RangeError);

      // Truncated buffers
      assert.throws(() => CborCodec.decode(new Uint8Array(0)), RangeError);
      assert.throws(() => CborCodec.decode(new Uint8Array([0x63, 0x61])), RangeError); // tstr len 3, 1 byte
      assert.throws(() => CborCodec.decode(new Uint8Array([0x82, 0x01])), RangeError); // array len 2, 1 item

      // Trailing bytes rejection by default
      const withTrailing = new Uint8Array([...CborCodec.encode("ok"), 0x01]);
      assert.throws(() => CborCodec.decode(withTrailing), RangeError);
      assert.equal(CborCodec.decode(withTrailing, { allowTrailingBytes: true }), "ok");

      // Depth limit on encode & decode
      const deep = { a: { b: { c: 1 } } };
      assert.throws(() => CborCodec.encode(deep, { maxDepth: 2 }), RangeError);
      const encodedDeep = CborCodec.encode(deep);
      assert.throws(() => CborCodec.decode(encodedDeep, { maxDepth: 2 }), RangeError);

      // __proto__ / constructor / prototype pollution protection
      const rawMapBytes = CborCodec.encode(
        JSON.parse('{"__proto__":{"polluted":true},"constructor":"bad","safe":1}'),
      );
      const decodedMap = CborCodec.decode(rawMapBytes);
      assert.deepEqual(decodedMap, { safe: 1 });
      assert.equal(Reflect.get({}, "polluted"), undefined);

      // Invalid UTF-8 rejected in major type 3 (0x62, 0xC3, 0x28)
      const badUtf8 = new Uint8Array([98, 195, 40]);
      assert.throws(() => CborCodec.decode(badUtf8), TypeError);

      // Circular reference and unsupported types rejected on encode
      const circular: Record<string, unknown> = {};
      circular["self"] = circular;
      assert.throws(() => CborCodec.encode(circular), TypeError);
      assert.throws(() => CborCodec.encode(() => undefined), TypeError);
      assert.throws(() => CborCodec.encode(Symbol("s")), TypeError);
    });
  });

  void describe("WireFramer", () => {
    void it("negotiates RFC 9110 Accept and Accept-Encoding q-values and enforces BREACH compression policy", () => {
      assert.equal(
        WireFramer.negotiateEncoding("application/cbor;q=0, application/json;q=0.5"),
        "json",
      );
      assert.equal(
        WireFramer.negotiateEncoding("application/json;q=0.4, application/cbor;q=0.9"),
        "cbor",
      );
      assert.equal(
        WireFramer.negotiateEncoding("application/*;q=0.8, application/x-protobuf;q=0.8"),
        "protobuf",
      );

      const publicContract = defineContract({
        protocol: "http",
        method: "GET",
        path: "/v1/catalog",
        input: schema.object({}),
        output: schema.object({}),
        errors: [],
      });
      const safeAuthContract = defineContract({
        protocol: "http",
        method: "GET",
        path: "/v1/public-report",
        compression: { enabled: true, containsDynamicSecrets: false },
        input: schema.object({}),
        output: schema.object({}),
        errors: [],
      });
      const secretContract = defineContract({
        protocol: "http",
        method: "GET",
        path: "/v1/csrf",
        compression: { enabled: true, containsDynamicSecrets: true },
        input: schema.object({}),
        output: schema.object({}),
        errors: [],
      });

      // q=0 rejection and substring non-matching (x-abracadabra must NOT match br)
      assert.equal(
        WireFramer.shouldCompress({
          contract: publicContract,
          isAuthenticated: false,
          payloadByteLength: 2048,
          acceptEncoding: "br;q=0, gzip;q=0.5",
        }),
        "gzip",
      );
      assert.equal(
        WireFramer.shouldCompress({
          contract: publicContract,
          isAuthenticated: false,
          payloadByteLength: 2048,
          acceptEncoding: "x-abracadabra",
        }),
        "identity",
      );

      // BREACH: authenticated or cookie sessions refuse compression unless explicitly declared safe
      assert.equal(
        WireFramer.shouldCompress({
          contract: publicContract,
          isAuthenticated: true,
          payloadByteLength: 2048,
          acceptEncoding: "br, gzip",
        }),
        "identity",
      );
      assert.equal(
        WireFramer.shouldCompress({
          contract: publicContract,
          isAuthenticated: false,
          hasCookie: true,
          payloadByteLength: 2048,
          acceptEncoding: "br, gzip",
        }),
        "identity",
      );
      assert.equal(
        WireFramer.shouldCompress({
          contract: secretContract,
          isAuthenticated: true,
          payloadByteLength: 2048,
          acceptEncoding: "br, gzip",
          compressAuthenticatedByDefault: true,
        }),
        "identity",
      );
      assert.equal(
        WireFramer.shouldCompress({
          contract: safeAuthContract,
          isAuthenticated: true,
          hasCookie: true,
          payloadByteLength: 2048,
          acceptEncoding: "gzip;q=0.5, br;q=0.9",
        }),
        "br",
      );
    });

    void it("handles serialize(undefined) cleanly and strips __proto__/constructor/prototype on JSON deserialize", () => {
      const emptyJson = WireFramer.serialize(undefined, "json");
      assert.equal(emptyJson.bytes.byteLength, 0);
      assert.equal(WireFramer.deserialize(emptyJson.bytes, emptyJson.contentType), undefined);

      const cborUndef = WireFramer.serialize(undefined, "cbor");
      assert.equal(WireFramer.deserialize(cborUndef.bytes, cborUndef.contentType), undefined);

      const poisonedBytes = new TextEncoder().encode(
        '{"__proto__":{"polluted":true},"constructor":{"x":1},"prototype":{"y":2},"ok":true}',
      );
      const parsed = WireFramer.deserialize(poisonedBytes, "application/json; charset=utf-8");
      assert.deepEqual(parsed, { ok: true });
      assert.equal(Reflect.get({}, "polluted"), undefined);
    });
  });

  void describe("ContractVersionRouter", () => {
    void it("resolves case-insensitive headers and normalizes v2.1.0, V2, and 2", () => {
      assert.equal(
        ContractVersionRouter.resolveRequestedVersion({
          path: "/orders",
          headers: { "X-API-Version": "v2.1.0" },
        }),
        "v2",
      );
      assert.equal(
        ContractVersionRouter.resolveRequestedVersion({
          path: "/orders",
          headers: { "x-api-version": "V2" },
        }),
        "v2",
      );
      assert.equal(
        ContractVersionRouter.resolveRequestedVersion({
          path: "/orders",
          headers: { Accept: 'application/json; version="2"' },
        }),
        "v2",
      );
      assert.equal(
        ContractVersionRouter.resolveRequestedVersion({
          path: "/api/v3/orders",
          headers: { "X-API-Version": "1" },
        }),
        "v3",
      );
    });

    void it("enforces lifecycle expiration, sunset/link details, malformed date/NaN safety, and CRLF rejection", () => {
      const deprecatedContract = defineContract({
        protocol: "http",
        method: "GET",
        path: "/v1/orders",
        version: "1.2.0",
        deprecation: {
          deprecatedAtIso: "2026-01-01T00:00:00.000Z",
          sunsetAtIso: "2026-06-01T00:00:00.000Z",
          successorPath: "/v2/orders",
        },
        input: schema.object({}),
        output: schema.object({}),
        errors: [],
      });

      const activeRes = ContractVersionRouter.checkLifecycle(
        deprecatedContract,
        "V1",
        Date.parse("2026-05-01T00:00:00.000Z"),
      );
      assert.equal(activeRes.ok, true);
      assert.equal(activeRes.value["x-api-version"], "v1");
      assert.equal(activeRes.value["deprecation"], "@1767225600");
      assert.equal(activeRes.value["sunset"], "Mon, 01 Jun 2026 00:00:00 GMT");
      assert.equal(activeRes.value["link"], '</v2/orders>; rel="successor-version"');

      const expiredRes = ContractVersionRouter.checkLifecycle(
        deprecatedContract,
        "1",
        Date.parse("2026-06-01T00:00:00.000Z"),
      );
      assert.equal(expiredRes.ok, false);
      assert.equal(expiredRes.error.code, "VERSION_EXPIRED");
      const expiredDetails = expiredRes.error.details;
      assert.ok(expiredDetails !== undefined);
      assert.equal(expiredDetails["sunset"], "Mon, 01 Jun 2026 00:00:00 GMT");
      assert.equal(expiredDetails["link"], '</v2/orders>; rel="successor-version"');

      const nanNowRes = ContractVersionRouter.checkLifecycle(deprecatedContract, "v1", Number.NaN);
      assert.equal(nanNowRes.ok, false);
      assert.equal(nanNowRes.error.code, "INVALID_LIFECYCLE_TIMESTAMP");

      // Raw (non-defineContract) contract with malformed sunset date or CRLF successorPath
      const badDateContract = {
        protocol: "http" as const,
        path: "/v1/bad",
        deprecation: { sunsetAtIso: "not-a-date" },
        input: schema.object({}),
        output: schema.object({}),
        errors: [] as const,
      };
      const badDateRes = ContractVersionRouter.checkLifecycle(badDateContract, "v1");
      assert.equal(badDateRes.ok, false);
      assert.equal(badDateRes.error.code, "INVALID_CONTRACT_DEPRECATION");

      const crlfContract = {
        protocol: "http" as const,
        path: "/v1/crlf",
        deprecation: {
          sunsetAtIso: "2027-01-01T00:00:00.000Z",
          successorPath: "/v2/orders\r\nX-Injected: evil",
        },
        input: schema.object({}),
        output: schema.object({}),
        errors: [] as const,
      };
      const crlfRes = ContractVersionRouter.checkLifecycle(crlfContract, "v1");
      assert.equal(crlfRes.ok, false);
      assert.equal(crlfRes.error.code, "INVALID_CONTRACT_DEPRECATION");
    });
  });

  void describe("defineContract and defineServiceCatalog", () => {
    void it("deep-freezes contracts, rejects empty auditJustification/CRLF/bad policies, and detects duplicate routes", () => {
      const contract = defineContract({
        protocol: "http",
        method: "POST",
        path: "/v1/health",
        auth: { required: false, public: true, auditJustification: "Load balancer health probe" },
        limits: { maxBodyBytes: 1024 },
        rateLimit: { maxRequests: 100, windowMs: 60_000, keyBy: "ip" },
        input: schema.object({}),
        output: schema.object({ ok: schema.boolean() }),
        errors: ["UNAVAILABLE"],
      });

      assert.equal(Object.isFrozen(contract), true);
      assert.equal(Object.isFrozen(contract.auth), true);
      assert.equal(Object.isFrozen(contract.limits), true);
      assert.equal(Object.isFrozen(contract.rateLimit), true);
      assert.equal(Object.isFrozen(contract.errors), true);

      assert.throws(
        () =>
          defineContract({
            protocol: "http",
            path: "/v1/public",
            auth: { required: false, public: true, auditJustification: "   " },
            input: schema.object({}),
            output: schema.object({}),
            errors: [],
          }),
        RangeError,
      );

      assert.throws(
        () =>
          defineContract({
            protocol: "http",
            path: "/v1/legacy",
            deprecation: {
              sunsetAtIso: "2027-01-01T00:00:00.000Z",
              successorPath: "/v2/new\r\nInjected: 1",
            },
            input: schema.object({}),
            output: schema.object({}),
            errors: [],
          }),
        RangeError,
      );

      const dupContract = defineContract({
        protocol: "http",
        method: "POST",
        path: "/v1/health",
        input: schema.object({}),
        output: schema.object({}),
        errors: [],
      });

      assert.throws(
        () =>
          defineServiceCatalog("health-service", {
            version: "1.0.0",
            operations: { healthA: contract, healthB: dupContract },
          }),
        /Duplicate route/,
      );

      const catalog = defineServiceCatalog("health-service", {
        version: "1.0.0",
        allowDuplicateRoutes: true,
        operations: { healthA: contract, healthB: dupContract },
      });
      assert.equal(Object.isFrozen(catalog), true);
      assert.equal(Object.isFrozen(catalog.operations), true);
    });
  });
});
