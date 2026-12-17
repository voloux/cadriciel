# Result Pipeline Substrate

`@voloux/server/result-pipeline` provides the discriminated `Result` union, five canonical fault classes, runtime type guards, and exception-containment runner for `@voloux/server`. Every layer above this substrate returns typed outcomes instead of throwing control-flow exceptions across boundaries. This module is a universal ES2024 substrate with zero `node:*` imports.

## Responsibilities

- **Typed outcome envelopes:** Wraps success and failure states in frozen `Ok<TValue>` and `Err<TError>` records so callers handle errors explicitly through type narrowing.
- **Canonical fault taxonomy:** Normalizes failures into five `FaultClass` categories (`ValidationFault`, `AuthorizationFault`, `DomainConflict`, `TransientInfrastructureFault`, and `InternalFault`) via immutable `PlatformFault` objects.
- **Runtime structural verification:** Narrows `Result` values with `isOk` and `isErr` and validates arbitrary unknown values against the full `PlatformFault` schema with `isPlatformFault`.
- **Boundary exception containment:** Captures synchronous and asynchronous throws inside `BoundaryContainmentRunner`, applying redaction, truncation, observer callbacks, and optional exception mapping before falling back to `InternalFault`.

## Usage

```ts
import {
  BoundaryContainmentRunner,
  domainConflict,
  err,
  isOk,
  ok,
  validationFault,
} from "@voloux/server/result-pipeline";

import type { PlatformFault, Result } from "@voloux/server/result-pipeline";

async function transferBalance(
  amount: number,
  balance: number,
  correlationId: string,
): Promise<Result<{ readonly remaining: number }, PlatformFault>> {
  return BoundaryContainmentRunner.run(
    {
      layer: "service",
      operation: "transferBalance",
      correlationId,
      maxMessageLength: 256,
      redactMessage: (raw) => raw.replaceAll(/\b\d{12,19}\b/g, "[REDACTED]"),
    },
    async () => {
      if (amount <= 0) {
        return err(
          validationFault(
            [{ path: "amount", code: "min", message: "Amount must be positive." }],
            "Transfer validation failed.",
            correlationId,
          ),
        );
      }
      if (amount > balance) {
        return err(
          domainConflict("INSUFFICIENT_FUNDS", "Account balance is too low.", { correlationId }),
        );
      }
      return ok({ remaining: balance - amount });
    },
  );
}

const outcome = await transferBalance(50, 120, "corr-01");
if (isOk(outcome)) {
  console.log(outcome.value.remaining);
}
```

## Exports, Props, and Options

`@voloux/server/result-pipeline` exports the runtime helpers, guards, containment runner, and TypeScript types summarized below.

### Builders, Guards, and Runtime Containment

| Export                      | Kind      | Signature and Defaults                                                                                         | Constraints and Behavior                                                                                                                                                               |
| :-------------------------- | :-------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ok`                        | Function  | `ok(value)`                                                                                                    | Returns a shallowly frozen `Ok<TValue>` object (`{ ok: true, value }`).                                                                                                                |
| `err`                       | Function  | `err(error)`                                                                                                   | Returns a shallowly frozen `Err<TError>` object (`{ ok: false, error }`).                                                                                                              |
| `createPlatformFault`       | Function  | `createPlatformFault(input)`                                                                                   | Freezes the fault, `fieldErrors` array and items, and a shallow copy of `details`; drops negative or non-finite `retryAfterMs`.                                                        |
| `validationFault`           | Function  | `validationFault(fieldErrors, message = "Request validation failed.", correlationId?, details?)`               | Emits `code: "VALIDATION_FAILED"`, `faultClass: "ValidationFault"`, and `retryable: false`.                                                                                            |
| `authorizationFault`        | Function  | `authorizationFault(code = "UNAUTHORIZED", message = "Authorization required.", correlationId?, details?)`     | Emits `faultClass: "AuthorizationFault"` and `retryable: false`.                                                                                                                       |
| `domainConflict`            | Function  | `domainConflict(code, message?, options?)`                                                                     | Emits `faultClass: "DomainConflict"`; defaults `message` to `"Domain conflict: <code>."` and `options.retryable` to `false`.                                                           |
| `transientFault`            | Function  | `transientFault(code, message = "Transient infrastructure failure.", retryAfterMs?, correlationId?, details?)` | Emits `faultClass: "TransientInfrastructureFault"` and `retryable: true`.                                                                                                              |
| `internalFault`             | Function  | `internalFault(correlationId?, message = "An unexpected internal error occurred.", details?)`                  | Emits `code: "INTERNAL_ERROR"`, `faultClass: "InternalFault"`, and `retryable: false`.                                                                                                 |
| `isOk` / `isErr`            | Functions | `isOk(result)` / `isErr(result)`                                                                               | Type predicates narrowing `Result<TValue, TError>` to `Ok<TValue>` or `Err<TError>`.                                                                                                   |
| `isPlatformFault`           | Function  | `isPlatformFault(value)`                                                                                       | Checks own properties (`Object.hasOwn`), non-empty trimmed `code`, valid `FaultClass`, finite non-negative `retryAfterMs`, valid `fieldErrors`, and plain or null-prototype `details`. |
| `BoundaryContainmentRunner` | Class     | `run(options, fn)` / `runSync(options, fn)`                                                                    | Catches any thrown value, runs redaction and observer hooks, attempts `mapException`, and falls back to `internalFault`.                                                               |

_Source: `packages/server/src/result-pipeline/index.ts`, `builders/`, `guards/`, and `runtime/boundary_containment_runner.ts`._

### Types and `BoundaryContainmentOptions`

| Export or Option                                  | Type                                             | Default                 | Constraints and Behavior                                                                                                                                   |
| :------------------------------------------------ | :----------------------------------------------- | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Result<TValue, TError = never>`                  | Type                                             | `TError = never`        | Discriminated union of `Ok<TValue>` and `Err<TError>`.                                                                                                     |
| `Ok<TValue>` / `Err<TError>`                      | Interfaces                                       | Required fields         | Readonly wrappers keyed by literal boolean `ok`.                                                                                                           |
| `FaultClass`                                      | Type                                             | Five literal values     | `"ValidationFault" \| "AuthorizationFault" \| "DomainConflict" \| "TransientInfrastructureFault" \| "InternalFault"`.                                      |
| `FieldValidationIssue`                            | Interface                                        | Required fields         | Readonly `{ path: string; code: string; message: string }` for field-level validation errors.                                                              |
| `PlatformFault<TCode = string>`                   | Interface                                        | `TCode = string`        | Readonly fault envelope carrying `code`, `faultClass`, `message`, `retryable`, and optional `retryAfterMs`, `correlationId`, `fieldErrors`, and `details`. |
| `BoundaryContainmentOptions.layer`                | `string`                                         | Required                | Layer identifier forwarded to `onUnhandledException`.                                                                                                      |
| `BoundaryContainmentOptions.operation`            | `string`                                         | Required                | Operation identifier forwarded to `onUnhandledException`.                                                                                                  |
| `BoundaryContainmentOptions.correlationId`        | `string \| undefined`                            | `undefined`             | Forwarded to observer telemetry and fallback `internalFault`.                                                                                              |
| `BoundaryContainmentOptions.defaultMessage`       | `string \| undefined`                            | `internalFault` default | Overrides the fallback `InternalFault` message when `mapException` does not return a valid fault.                                                          |
| `BoundaryContainmentOptions.includeStack`         | `boolean \| undefined`                           | `true` (extracts stack) | Setting `false` omits stack extraction before observer delivery.                                                                                           |
| `BoundaryContainmentOptions.maxMessageLength`     | `number \| undefined`                            | Unbounded               | Truncates `errorName`, `redactedMessage`, and `cause` to `Math.floor(maxMessageLength)` characters when finite and non-negative.                           |
| `BoundaryContainmentOptions.maxStackLength`       | `number \| undefined`                            | Unbounded               | Truncates `stack` to `Math.floor(maxStackLength)` characters when finite and non-negative.                                                                 |
| `BoundaryContainmentOptions.redactMessage`        | `(raw: string) => string`                        | Identity                | Transforms extracted error strings; thrown errors or non-string returns produce `"[REDACTED:FAILED]"`.                                                     |
| `BoundaryContainmentOptions.mapException`         | `(error: unknown) => PlatformFault \| undefined` | `undefined`             | Maps known exceptions to a `PlatformFault` verified by `isPlatformFault`; thrown errors are swallowed.                                                     |
| `BoundaryContainmentOptions.onUnhandledException` | `(details) => void`                              | `undefined`             | Receives sanitized exception metadata; observer failures are swallowed to preserve containment.                                                            |

_Source: `packages/server/src/result-pipeline/types/` and `runtime/boundary_containment_runner.ts`._

## Layout and Scoped Tests

- **`builders/`:** Constructors for `ok`, `err`, `createPlatformFault`, and the five fault-class helpers.
- **`guards/`:** Type predicates `isOk`, `isErr`, and structural `isPlatformFault`.
- **`runtime/`:** `BoundaryContainmentRunner` for synchronous and asynchronous exception containment.
- **`types/`:** Readonly interfaces and union definitions for results, faults, and containment options.
- **`tests/`:** Unit and cross-realm verification suite in `result_pipeline.test.ts`.

Build the package before running the scoped test file because tests import compiled JavaScript artifacts from `packages/server/dist/result-pipeline/`.

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/result-pipeline/tests/result_pipeline.test.ts
```
