# Post-Quantum Cryptography Substrate

The `@voloux/server/crypto` subpath implements post-quantum envelope encryption, digital signing, blind indexing, runtime capability inspection, and post-quantum authentication tokens for `@voloux/server`. It exposes `ML-KEM`, `ML-DSA`, and `SLH-DSA` profiles with binary `v2` header authentication, bounded data encryption key caching, key rotation, and zeroization on disposal. This module targets the Node.js runtime: Node.js 24.7+ with OpenSSL 3.5+ for native post-quantum primitives, or Node.js 22.20+ with `allowNode22Shim: true` in `hybrid` or `pqc-preferred` mode.

## Responsibilities

- **Post-quantum envelope encryption and rotation:** Wrap 32-byte AES-256-GCM data encryption keys using `ML-KEM-512`, `ML-KEM-768`, or `ML-KEM-1024` (with optional Node.js 22 shim outside `pqc-only`), support live `rotateKey` and `reEncryptIfStale`, and zeroize key buffers in `dispose`.
- **Header-authenticated binary envelopes:** Encode and decode `v1` and `v2` envelopes in `EnvelopeCipher` while rotating cached session keys after `maxEncryptionsPerDek`. Version `2` envelopes bind all binary header fields plus optional caller associated data into AES-256-GCM authentication.
- **Hybrid and stateless post-quantum signatures:** Sign and verify payloads with `ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, `SLH-DSA-SHA2-128s`, or `SLH-DSA-SHA2-128f`, pairing every signature with Ed25519 when `mode` is `"hybrid"`.
- **Post-quantum tokens with opaque fallback:** Issue and verify RFC 9964 JSON Web Signatures and cache-backed `vopq_` opaque reference tokens in `PqcTokenCodec`, validating `iss`, `aud`, `nbf`, `exp` with `clockSkewSec`, algorithm allowlists, revocation stores, and `isRevoked` hooks.
- **Deterministic blind indexes and TLS policy validation:** Compute normalized, domain-separated HMAC-SHA256 blind indexes with constant-time verification via `BlindIndexEngine`, and audit Node.js post-quantum capabilities and RFC 10024 hybrid TLS groups via `PqcRuntimeInspector`.

## Usage

The example below probes native post-quantum capabilities, validates a hybrid Transport Layer Security policy, encrypts an envelope, rotates an `SLH-DSA` audit signing key, and issues an RFC 9964 token.

```ts
import { inMemoryPqcCrypto, PqcRuntimeInspector, PqcTokenCodec } from "@voloux/server/crypto";

const report = PqcRuntimeInspector.inspect();
const tlsErrors = PqcRuntimeInspector.validateTlsPolicy({
  minVersion: "TLSv1.3",
  keyExchangeGroups: ["X25519MLKEM768", "X25519"],
});

const cryptoProvider = inMemoryPqcCrypto({
  mode: report.shimRequired ? "pqc-preferred" : "pqc-only",
  dekCache: { maxEntries: 128, ttlMs: 30_000, maxEncryptionsPerDek: 5000, envelopeVersion: 2 },
  maxRetainedKeyVersions: 3,
});

const encrypted = await cryptoProvider.encryptEnvelope(
  "fieldEncryption",
  new TextEncoder().encode("sensitive-payload"),
  new TextEncoder().encode("tenant-1:order-42"),
);

const rotated = await cryptoProvider.rotateKey("auditSigning");

const codec = new PqcTokenCodec({
  crypto: cryptoProvider,
  expectedIssuer: "https://auth.example.internal",
  expectedAudience: "api.example.internal",
  clockSkewSec: 15,
});

const nowSec = Math.floor(Date.now() / 1000);
const issued = await codec.issue({
  sub: "user-7",
  tenantId: "tenant-1",
  scopes: ["orders:read"],
  roles: ["member"],
  iat: nowSec,
  exp: nowSec + 900,
  nbf: nowSec,
  iss: "https://auth.example.internal",
  aud: "api.example.internal",
  jti: "jti-001",
});

cryptoProvider.dispose();
```

## Exports, Props, and Options

The subpath exports six runtime classes, two provider factories, and seven TypeScript interfaces.

### Runtime Exports

| Symbol                                           | Kind            | Role and Key Members                                                                                                                                                                                                                 |
| :----------------------------------------------- | :-------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NodePqcCryptoAdapter` / `kmsPqcCryptoProvider`  | Class / Factory | `CryptoProviderPort` implementation exposing `encryptEnvelope`, `decryptEnvelope`, `reEncryptIfStale`, `computeBlindIndex`, `sign`, `verify`, `rotateKey`, `selfTest`, `getProfileStatus`, `runtimeReport`, `config`, and `dispose`. |
| `InMemoryPqcCryptoAdapter` / `inMemoryPqcCrypto` | Class / Factory | Local-backend subclass of `NodePqcCryptoAdapter` with defaults for `fieldEncryption`, `tokenSigning`, and `auditSigning` profiles.                                                                                                   |
| `EnvelopeCipher`                                 | Class           | AES-256-GCM envelope codec and bounded session key cache exposing `getOrCreateSessionDek`, `getCachedUnwrappedDek`, `encryptWithDek`, `decryptWithDek`, `clear`, `dispose`, `encodeHeader`, and `decodeHeader`.                      |
| `PqcTokenCodec`                                  | Class           | RFC 9964 post-quantum token issuer and verifier exposing `issue`, `verify`, and `revoke` with automatic or forced opaque cache fallback.                                                                                             |
| `BlindIndexEngine`                               | Class           | Static HMAC-SHA256 blind-index helper exposing `compute` and timing-safe `verify`.                                                                                                                                                   |
| `PqcRuntimeInspector`                            | Class           | Static capability probe and TLS 1.3 policy validator exposing `inspect` and `validateTlsPolicy`.                                                                                                                                     |

_Source: `packages/server/src/crypto/index.ts`, `adapters/*.ts`, `envelope/envelope_cipher.ts`, `runtime/*.ts`, and `tokens/pqc_token_codec.ts`._

### Configuration Options and Types

| Type and Property                                                                      | Type                                                                                                                                                                                                                             | Default                                                       | Constraint or Behavior                                                                                                                                                                                                                                 |
| :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `KmsPqcCryptoConfig.kmsBackend` / `rootKeyId`                                          | Union / `string \| { secretPath }`                                                                                                                                                                                               | Required                                                      | Backends: `aws-kms`, `gcp-kms`, `azure-key-vault`, `vault`, `pkcs11-hsm`, or `local`.                                                                                                                                                                  |
| `KmsPqcCryptoConfig.mode` / `allowNode22Shim`                                          | `PqcSecurityMode` / `boolean`                                                                                                                                                                                                    | `"pqc-preferred"` (in-memory) / `true`                        | Modes: `"hybrid"`, `"pqc-preferred"`, or `"pqc-only"`. Strict `"pqc-only"` disables shims and throws without native OpenSSL 3.5+ primitives.                                                                                                           |
| `KmsPqcCryptoConfig.maxRetainedKeyVersions`                                            | `number`                                                                                                                                                                                                                         | `undefined` (unbounded)                                       | Floored `>= 1`; evicts oldest inactive key versions on `rotateKey` and zeroes evicted symmetric buffers.                                                                                                                                               |
| `KmsPqcCryptoConfig.profiles` (`CryptoProfileConfig`)                                  | `fieldEncryption`, `tokenSigning`, `auditSigning`, `blindIndex`                                                                                                                                                                  | `ML-KEM-768`, `ML-DSA-65`, `SLH-DSA-SHA2-128s`, `HMAC-SHA256` | Supports `ML-KEM-512/768/1024`, `ML-DSA-44/65/87`, and `SLH-DSA-SHA2-128s/128f`.                                                                                                                                                                       |
| `EnvelopeCipher` / `dekCache` options                                                  | `maxDekCacheEntries`, `dekCacheTtlMs`, `maxEncryptionsPerDek`, `envelopeVersion`                                                                                                                                                 | `256` / `60_000` / `10_000` / `2`                             | `0` disables caching; `v2` authenticates the full binary header plus optional caller associated data; `maxEncryptionsPerDek` rotates and zeroes session keys.                                                                                          |
| `PqcTokenCodec` options                                                                | `crypto`, `cache?`, `profile?`, `opaqueFallbackThresholdBytes?`, `clockSkewSec?`, `expectedIssuer?`, `expectedAudience?`, `maxTokenBytes?`, `opaquePrefix?`, `hashOpaqueCacheKey?`, `allowedAlgorithms?`, `isRevoked?`, `clock?` | `"tokenSigning"`, `4096`, `0`, `16_384`, `"vopq_"`, `true`    | Rejects `"none"` algorithms, enforces `exp`, `nbf`, `iss`, and `aud`, and falls back to opaque cache handles when exceeding byte threshold or when `issue` sets `forceOpaque: true`.                                                                   |
| `BlindIndexEngine` options                                                             | `normalization?`, `caseFolding?`, `context?`                                                                                                                                                                                     | `"NFC"` / `true` / `undefined`                                | Normalizes Unicode (`"NFC"`, `"NFKC"`, or `"none"`), trims, case-folds, and length-prefixes `context`; rejects empty keys.                                                                                                                             |
| `PqcRuntimeReport` / `CryptoEnvelopeHeader` / `PqcTokenClaims` / `PqcTokenIssueResult` | Interfaces                                                                                                                                                                                                                       | N/A                                                           | Frozen runtime probe result, decoded envelope metadata, validated token claim payload (`sub`, `tenantId`, `scopes`, `roles`, `iat`, `exp`, optional `nbf`, `iss`, `aud`, `jti`, `custom`), and issue result (`"jose-ml-dsa"` or `"opaque-reference"`). |

_Source: `packages/server/src/crypto/types/*.ts`, `envelope/envelope_cipher.ts`, and `tokens/pqc_token_codec.ts`._

## Layout and Scoped Tests

- **`adapters/`:** Contains `NodePqcCryptoAdapter` and `InMemoryPqcCryptoAdapter`.
- **`envelope/`:** Contains `EnvelopeCipher` implementing `v1` and `v2` binary framing, header associated-data binding, and bounded key caching with eviction and zeroization.
- **`factories/`:** Exposes `kmsPqcCryptoProvider` and `inMemoryPqcCrypto`.
- **`runtime/`:** Contains `BlindIndexEngine` and `PqcRuntimeInspector`.
- **`tokens/`:** Contains `PqcTokenCodec` for RFC 9964 signatures, claim checks, revocation, and opaque reference tokens.
- **`types/`:** Defines `CryptoEnvelopeHeader`, `CryptoProfileConfig`, `KmsPqcCryptoConfig`, `PqcRuntimeReport`, `PqcSecurityMode`, `PqcTokenClaims`, and `PqcTokenIssueResult`.
- **`tests/`:** Contains the isolated unit suite in `crypto_pqc.test.ts` verifying `v2` header tampering rejection, `maxEncryptionsPerDek` rotation, `SLH-DSA` signing, key rotation, `dispose` zeroization, and token claim enforcement.

Build `@voloux/server` into `dist/` before executing the scoped test suite from the repository root:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/crypto/tests/crypto_pqc.test.ts
```
