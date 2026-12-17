import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";

import {
  authorizationFault,
  BoundaryContainmentRunner,
  createPlatformFault,
  domainConflict,
  err,
  internalFault,
  isErr,
  isOk,
  isPlatformFault,
  ok,
  transientFault,
  validationFault,
} from "../../../dist/result-pipeline/index.js";

import type { PlatformFault, Result } from "../../../dist/result-pipeline/index.js";

function throwHostile(value: unknown): never {
  vm.runInNewContext("throw value", { value });
  throw new Error("unreachable");
}

void describe("result-pipeline", () => {
  void describe("Result primitives, canonical fault builders, and isPlatformFault", () => {
    void it("freezes ok/err wrappers and narrows discriminated unions via isOk/isErr", () => {
      const success: Result<number, string> = ok(42);
      const failure: Result<number, string> = err("E_FAIL");

      assert.equal(Object.isFrozen(success), true);
      assert.equal(Object.isFrozen(failure), true);
      assert.equal(isOk(success), true);
      assert.equal(isErr(success), false);
      assert.equal(isOk(failure), false);
      assert.equal(isErr(failure), true);

      if (isOk(success)) {
        assert.equal(success.value, 42);
      }
      if (isErr(failure)) {
        assert.equal(failure.error, "E_FAIL");
      }
    });

    void it("builds frozen canonical faults with optional details and sanitizes invalid retryAfterMs", () => {
      const vFault = validationFault(
        [{ path: "email", code: "invalid_email", message: "Bad email" }],
        "Invalid payload",
        "corr-1",
        { source: "body" },
      );
      assert.equal(vFault.faultClass, "ValidationFault");
      assert.equal(vFault.code, "VALIDATION_FAILED");
      assert.equal(vFault.retryable, false);
      assert.equal(Object.isFrozen(vFault), true);
      assert.equal(Object.isFrozen(vFault.fieldErrors), true);
      assert.equal(Object.isFrozen(vFault.fieldErrors?.[0]), true);
      assert.equal(Object.isFrozen(vFault.details), true);

      const authFault = authorizationFault("FORBIDDEN", "Access denied", "corr-2", {
        role: "guest",
      });
      assert.equal(authFault.faultClass, "AuthorizationFault");
      assert.equal(authFault.code, "FORBIDDEN");
      assert.equal(authFault.retryable, false);
      assert.deepEqual(authFault.details, { role: "guest" });

      const conflict = domainConflict("VERSION_MISMATCH", "Stale version", {
        retryable: true,
        retryAfterMs: 250,
        correlationId: "corr-3",
        details: { expected: 3 },
      });
      assert.equal(conflict.faultClass, "DomainConflict");
      assert.equal(conflict.retryable, true);
      assert.equal(conflict.retryAfterMs, 250);

      const transientInvalidRetry = transientFault("DB_TIMEOUT", "Timed out", Number.NaN, "corr-4");
      assert.equal(transientInvalidRetry.faultClass, "TransientInfrastructureFault");
      assert.equal(transientInvalidRetry.retryable, true);
      assert.equal("retryAfterMs" in transientInvalidRetry, false);

      const transientNegativeRetry = transientFault("DB_BUSY", "Busy", -50);
      assert.equal("retryAfterMs" in transientNegativeRetry, false);

      const transientNegZero = transientFault("DB_RETRY", "Retry now", -0);
      assert.equal(Object.is(transientNegZero.retryAfterMs, 0), true);

      const internal = internalFault("corr-5", "Internal failure", { stage: "handler" });
      assert.equal(internal.faultClass, "InternalFault");
      assert.equal(internal.code, "INTERNAL_ERROR");
      assert.equal(internal.retryable, false);
      assert.deepEqual(internal.details, { stage: "handler" });
    });

    void it("strictly validates optional fields and rejects prototype-inherited properties in isPlatformFault", () => {
      const valid = createPlatformFault({
        code: "RATE_LIMITED",
        faultClass: "TransientInfrastructureFault",
        message: "Slow down",
        retryable: true,
        retryAfterMs: 1000,
        correlationId: "corr-9",
        fieldErrors: [{ path: "limit", code: "exceeded", message: "Too fast" }],
        details: { bucket: "api" },
      });
      assert.equal(isPlatformFault(valid), true);

      // Inherited required keys must fail
      const inheritedFault: unknown = Object.create(valid);
      assert.equal(isPlatformFault(inheritedFault), false);

      // Inherited optional field must fail
      const withInheritedDetails: unknown = Object.assign(
        Object.create({ details: { leaked: true } }),
        { code: "E1", faultClass: "InternalFault", message: "err", retryable: false },
      );
      assert.equal(isPlatformFault(withInheritedDetails), false);

      // Malformed optional fields must fail
      const invalidCases: readonly unknown[] = [
        { code: "   ", faultClass: "InternalFault", message: "x", retryable: false },
        { code: "E1", faultClass: "UnknownClass", message: "x", retryable: false },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          retryAfterMs: -1,
        },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          retryAfterMs: Number.NaN,
        },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          correlationId: 123,
        },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          fieldErrors: [{ path: "a", code: "b" }],
        },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          details: ["not-a-record"],
        },
        {
          code: "E1",
          faultClass: "InternalFault",
          message: "x",
          retryable: false,
          details: new Date(),
        },
      ];

      for (const candidate of invalidCases) {
        assert.equal(isPlatformFault(candidate), false);
      }
    });
  });

  void describe("BoundaryContainmentRunner.run and runSync", () => {
    void it("contains hostile throws (null-proto, Symbol, throwing toString/getters) without rethrowing", async () => {
      const observed: Array<{ readonly errorName: string; readonly redactedMessage: string }> = [];
      const baseOptions = {
        layer: "service",
        operation: "execute",
        correlationId: "corr-hostile",
        onUnhandledException: (details: {
          readonly errorName: string;
          readonly redactedMessage: string;
        }): void => {
          observed.push({ errorName: details.errorName, redactedMessage: details.redactedMessage });
        },
      };

      const nullProtoObj: Record<string, unknown> = { reason: "raw-null-proto" };
      Object.setPrototypeOf(nullProtoObj, null);
      const resNullProto = await BoundaryContainmentRunner.run<never, PlatformFault>(
        baseOptions,
        () => throwHostile(nullProtoObj),
      );
      assert.equal(resNullProto.ok, false);
      assert.equal(resNullProto.error.code, "INTERNAL_ERROR");
      assert.equal(resNullProto.error.correlationId, "corr-hostile");

      const resSymbol = BoundaryContainmentRunner.runSync<never, PlatformFault>(baseOptions, () =>
        throwHostile(Symbol("hostile-sym")),
      );
      assert.equal(resSymbol.ok, false);

      const throwingToString = {
        toString(): string {
          throw new Error("toString exploded");
        },
      };
      const resBadToString = BoundaryContainmentRunner.runSync<never, PlatformFault>(
        baseOptions,
        () => throwHostile(throwingToString),
      );
      assert.equal(resBadToString.ok, false);

      const throwingGetters = {};
      Object.defineProperties(throwingGetters, {
        name: {
          get(): string {
            throw new Error("name getter boom");
          },
        },
        message: {
          get(): string {
            throw new Error("message getter boom");
          },
        },
        stack: {
          get(): string {
            throw new Error("stack getter boom");
          },
        },
        cause: {
          get(): unknown {
            throw new Error("cause getter boom");
          },
        },
      });
      const resBadGetters = await BoundaryContainmentRunner.run<never, PlatformFault>(
        baseOptions,
        async () => {
          await Promise.resolve();
          throwHostile(throwingGetters);
        },
      );
      assert.equal(resBadGetters.ok, false);

      assert.equal(observed.length, 4);
      const firstObs = observed[0];
      const secondObs = observed[1];
      const thirdObs = observed[2];
      const fourthObs = observed[3];
      assert.ok(
        firstObs !== undefined &&
          secondObs !== undefined &&
          thirdObs !== undefined &&
          fourthObs !== undefined,
      );
      assert.equal(firstObs.redactedMessage, '{"reason":"raw-null-proto"}');
      assert.equal(secondObs.redactedMessage, "Symbol(hostile-sym)");
      assert.equal(thirdObs.redactedMessage, "[Unserializable error]");
      assert.equal(fourthObs.errorName, "UnknownError");
      assert.equal(fourthObs.redactedMessage, "[Unserializable error]");
    });

    void it("extracts cross-realm Error-like objects, preserves cause, redacts fields, and enforces truncation/includeStack/mapException", async () => {
      const captured: Array<{
        readonly errorName: string;
        readonly redactedMessage: string;
        readonly stack?: string | undefined;
        readonly cause?: string | undefined;
      }> = [];

      const crossRealmError: unknown = vm.runInNewContext(
        'Object.assign(new TypeError("secret=abc123 failed"), { cause: new RangeError("token=xyz999 out of range") })',
      );

      const res = await BoundaryContainmentRunner.run<never, PlatformFault>(
        {
          layer: "controller",
          operation: "createPayment",
          maxMessageLength: 24,
          includeStack: false,
          redactMessage: (raw) =>
            raw
              .replaceAll(/secret=\S+/g, "secret=[REDACTED]")
              .replaceAll(/token=\S+/g, "token=[REDACTED]"),
          onUnhandledException: (details) => {
            captured.push(details);
          },
          mapException: (thrown): PlatformFault | undefined => {
            if (
              typeof thrown === "object" &&
              thrown !== null &&
              "name" in thrown &&
              thrown.name === "TypeError"
            ) {
              return domainConflict("MAPPED_TYPE_FAULT", "Safe mapped fault");
            }
            return undefined;
          },
        },
        () => throwHostile(crossRealmError),
      );

      assert.equal(res.ok, false);
      assert.equal(res.error.code, "MAPPED_TYPE_FAULT");
      assert.equal(captured.length, 1);
      const event = captured[0];
      assert.ok(event !== undefined);
      assert.equal(event.errorName, "TypeError");
      assert.equal(event.redactedMessage, "secret=[REDACTED] failed");
      assert.equal(event.redactedMessage.length <= 24, true);
      assert.equal(event.stack, undefined);
      assert.equal(event.cause?.startsWith("RangeError: token=[REDAC"), true);
    });

    void it("contains throwing redactMessage, onUnhandledException, and invalid/throwing mapException callbacks", () => {
      let seenRedactedMessage = "";
      let seenStack = "";
      const resRedactorThrows = BoundaryContainmentRunner.runSync<never, PlatformFault>(
        {
          layer: "persistence",
          operation: "save",
          defaultMessage: "Safe fallback message",
          redactMessage: () => {
            throw new Error("redactor crashed");
          },
          onUnhandledException: (details) => {
            seenRedactedMessage = details.redactedMessage;
            seenStack = details.stack ?? "";
          },
        },
        () => {
          throw new Error("sensitive db detail");
        },
      );

      assert.equal(resRedactorThrows.ok, false);
      assert.equal(resRedactorThrows.error.code, "INTERNAL_ERROR");
      assert.equal(resRedactorThrows.error.message, "Safe fallback message");
      assert.equal(seenRedactedMessage, "[REDACTED:FAILED]");
      assert.equal(seenStack, "[REDACTED:FAILED]");

      const resObserverAndMapperThrow = BoundaryContainmentRunner.runSync<never, PlatformFault>(
        {
          layer: "persistence",
          operation: "delete",
          onUnhandledException: () => {
            throw new Error("telemetry sink down");
          },
          mapException: () => {
            throw new Error("mapper crashed");
          },
        },
        () => {
          throw new Error("boom");
        },
      );
      assert.equal(resObserverAndMapperThrow.ok, false);
      assert.equal(resObserverAndMapperThrow.error.code, "INTERNAL_ERROR");
    });
  });
});
