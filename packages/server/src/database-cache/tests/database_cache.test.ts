import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { createConnection } from "node:net";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";

import { NodePqcCryptoAdapter } from "../../../dist/crypto/index.js";
import {
  ConnectionPoolManager,
  DriverTelemetryScrubber,
  HttpTransportAdapter,
  InMemoryBrokerAdapter,
  InMemoryBucketAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemorySearchAdapter,
  InMemorySecretsAdapter,
  NatsBrokerAdapter,
  PostgresAdapter,
  ReplicaFailoverRouter,
  SchemaDriftGuard,
  standardAdapters,
  ValkeyAdapter,
} from "../../../dist/database-cache/index.js";
import { DeterministicClock } from "../../../dist/domain/index.js";
import { ok } from "../../../dist/result-pipeline/index.js";

import type { IncomingHttpHeaders } from "node:http";

import type { OutboxMessageRecord } from "../../../dist/ports/index.js";

async function sendRawHttp(options: {
  readonly port: number;
  readonly method: string;
  readonly path: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string | readonly string[];
}): Promise<{
  readonly statusCode: number;
  readonly headers: IncomingHttpHeaders;
  readonly body: Buffer;
}> {
  return new Promise((resolve, reject) => {
    let responded = false;
    const req = httpRequest(
      {
        host: "127.0.0.1",
        port: options.port,
        method: options.method,
        path: options.path,
        headers: options.headers,
      },
      (res) => {
        responded = true;
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
        });
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on("error", (error) => {
      // Server may destroy socket immediately after sending 413 response.
      if (responded) {
        return;
      }
      reject(error);
    });
    if (typeof options.body === "string") {
      req.end(options.body);
    } else if (Array.isArray(options.body)) {
      for (const chunk of options.body) {
        req.write(chunk);
      }
      req.end();
    } else {
      req.end();
    }
  });
}

function makeOutboxMsg(id: string, topic: string, payload: unknown = { id }): OutboxMessageRecord {
  return {
    id,
    topic,
    kind: "event",
    payload,
    headers: { "x-test": "1" },
    partitionKey: id,
    attempts: 0,
    maxAttempts: 5,
    status: "pending",
    createdAtMs: 1_700_000_000_000,
  };
}

void describe("Layer 6 Database, Cache, Broker & Transport", () => {
  void describe("HttpTransportAdapter", () => {
    void it("rejects oversized Content-Length and chunked streams with 413, returns 400 on bad percent-encoding, prioritizes static routes, and guards probes/204/compression", async () => {
      const transport = new HttpTransportAdapter({
        host: "127.0.0.1",
        port: 0,
        limits: { maxBodyBytes: 64 },
      });

      // Register parameterized route BEFORE static route to prove specificity sorting.
      transport.registerRoute("http", "GET", "/users/:id", async (req) => {
        await Promise.resolve();
        return {
          statusCode: 200,
          headers: { "content-type": "application/json" },
          body: { route: "param", id: req.params["id"] },
        };
      });
      transport.registerRoute("http", "GET", "/users/me", async () => {
        await Promise.resolve();
        return {
          statusCode: 200,
          headers: { "content-type": "application/json" },
          body: { route: "static" },
        };
      });
      transport.registerRoute("http", "POST", "/echo", async (req) => {
        await Promise.resolve();
        return { statusCode: 200, headers: { "content-type": "application/json" }, body: req.body };
      });
      transport.registerRoute("http", "DELETE", "/empty", async () => {
        await Promise.resolve();
        return { statusCode: 204, headers: { "x-custom": "ok" }, body: { ignored: true } };
      });
      transport.registerRoute("http", "GET", "/big", async () => {
        await Promise.resolve();
        return {
          statusCode: 200,
          headers: { "content-type": "application/json" },
          body: { payload: "a".repeat(1024) },
        };
      });

      let unhandled = 0;
      const onUnhandled = (): void => {
        unhandled += 1;
      };
      process.on("unhandledRejection", onUnhandled);

      try {
        const started = await transport.start();
        assert.equal(started.ok, true);
        const addr = transport.getAddress();
        assert.notEqual(addr, null);
        if (addr === null) {
          return;
        }

        // Early 413 on declared oversized Content-Length.
        const oversizedCl = await sendRawHttp({
          port: addr.port,
          method: "POST",
          path: "/echo",
          headers: { "content-type": "application/json", "content-length": "512" },
          body: JSON.stringify({ data: "x".repeat(480) }),
        });
        assert.equal(oversizedCl.statusCode, 413);

        // Early 413 on chunked stream exceeding maxBodyBytes.
        const oversizedChunked = await sendRawHttp({
          port: addr.port,
          method: "POST",
          path: "/echo",
          headers: { "content-type": "application/json", "transfer-encoding": "chunked" },
          body: ['{"a":"', "x".repeat(40), "y".repeat(40), '"}'],
        });
        assert.equal(oversizedChunked.statusCode, 413);

        // Malformed percent-encoding returns 400 with zero unhandled rejections.
        const badEnc = await sendRawHttp({
          port: addr.port,
          method: "GET",
          path: "/users/%E0%A4%A",
        });
        assert.equal(badEnc.statusCode, 400);
        assert.equal(unhandled, 0);

        // Static route beats :param route.
        const staticRes = await sendRawHttp({ port: addr.port, method: "GET", path: "/users/me" });
        assert.deepEqual(JSON.parse(staticRes.body.toString("utf8")), { route: "static" });
        const paramRes = await sendRawHttp({ port: addr.port, method: "GET", path: "/users/42" });
        assert.deepEqual(JSON.parse(paramRes.body.toString("utf8")), { route: "param", id: "42" });

        // /livez and /readyz reject POST with 405 and allow GET.
        const livezPost = await sendRawHttp({ port: addr.port, method: "POST", path: "/livez" });
        assert.equal(livezPost.statusCode, 405);
        assert.equal(livezPost.headers.allow, "GET, HEAD");
        const readyzPost = await sendRawHttp({ port: addr.port, method: "POST", path: "/readyz" });
        assert.equal(readyzPost.statusCode, 405);
        const readyzGet = await sendRawHttp({ port: addr.port, method: "GET", path: "/readyz" });
        assert.equal(readyzGet.statusCode, 200);

        // 204 preserves empty body.
        const noContent = await sendRawHttp({ port: addr.port, method: "DELETE", path: "/empty" });
        assert.equal(noContent.statusCode, 204);
        assert.equal(noContent.body.byteLength, 0);

        // Compression respects q=0 and sets Vary: Accept-Encoding.
        const qZero = await sendRawHttp({
          port: addr.port,
          method: "GET",
          path: "/big",
          headers: { "accept-encoding": "gzip;q=0, br;q=0" },
        });
        assert.equal(qZero.statusCode, 200);
        assert.equal(qZero.headers["content-encoding"], undefined);
        assert.match(qZero.headers.vary ?? "", /Accept-Encoding/i);

        const gzipped = await sendRawHttp({
          port: addr.port,
          method: "GET",
          path: "/big",
          headers: { "accept-encoding": "gzip" },
        });
        assert.equal(gzipped.statusCode, 200);
        assert.equal(gzipped.headers["content-encoding"], "gzip");
        assert.match(gzipped.headers.vary ?? "", /Accept-Encoding/i);
        assert.deepEqual(JSON.parse(gunzipSync(gzipped.body).toString("utf8")), {
          payload: "a".repeat(1024),
        });
      } finally {
        process.off("unhandledRejection", onUnhandled);
        await transport.stop(1000);
      }
    });

    void it("fails closed when TLS cert/key are missing", async () => {
      const tlsTransport = new HttpTransportAdapter({
        host: "127.0.0.1",
        port: 0,
        tls: { minVersion: "TLSv1.3" },
      });
      const res = await tlsTransport.start();
      assert.equal(res.ok, false);
      assert.equal(tlsTransport.getAddress(), null);
      await tlsTransport.stop(500);
    });

    void it("handles WS upgrade rejection before 101, forwards headers/query, and encodes >=65,536-byte frames", async () => {
      const transport = new HttpTransportAdapter({ host: "127.0.0.1", port: 0 });
      let seenToken = "";
      let seenQuery = "";
      const largePayload = "Z".repeat(70_000);

      transport.registerStreamRoute("ws", "/ws/stream", async function* (req) {
        seenToken = req.headers["x-ws-token"] ?? "";
        seenQuery = req.query["room"] ?? "";
        await Promise.resolve();
        yield { data: largePayload };
      });

      try {
        const started = await transport.start();
        assert.equal(started.ok, true);
        const addr = transport.getAddress();
        assert.notEqual(addr, null);
        if (addr === null) {
          return;
        }

        // Unmatched WS route rejected with 404 before 101 Switching Protocols.
        const unmatchedResp = await new Promise<string>((resolve, reject) => {
          const sock = createConnection({ host: "127.0.0.1", port: addr.port });
          const chunks: Buffer[] = [];
          sock.on("connect", () => {
            sock.write(
              [
                "GET /ws/missing HTTP/1.1",
                "Host: localhost",
                "Upgrade: websocket",
                "Connection: Upgrade",
                "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==",
                "Sec-WebSocket-Version: 13",
                "",
                "",
              ].join("\r\n"),
            );
          });
          sock.on("data", (d: Buffer) => {
            chunks.push(d);
          });
          sock.on("end", () => {
            sock.destroy();
            resolve(Buffer.concat(chunks).toString("utf8"));
          });
          sock.on("error", (err) => {
            sock.destroy();
            reject(err);
          });
        });
        assert.match(unmatchedResp, /^HTTP\/1\.1 404 Not Found/);

        // Matched WS route receives headers/query and delivers 64-bit extended frame (>=65,536 bytes).
        const rawWs = await new Promise<Buffer>((resolve, reject) => {
          const sock = createConnection({ host: "127.0.0.1", port: addr.port });
          const chunks: Buffer[] = [];
          sock.on("connect", () => {
            sock.write(
              [
                "GET /ws/stream?room=alpha HTTP/1.1",
                "Host: localhost",
                "Upgrade: websocket",
                "Connection: Upgrade",
                "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==",
                "Sec-WebSocket-Version: 13",
                "X-Ws-Token: secret-ws",
                "",
                "",
              ].join("\r\n"),
            );
          });
          sock.on("data", (d: Buffer) => {
            chunks.push(d);
          });
          sock.on("end", () => {
            sock.destroy();
            resolve(Buffer.concat(chunks));
          });
          sock.on("error", (err) => {
            sock.destroy();
            reject(err);
          });
        });

        const headerEnd = rawWs.indexOf("\r\n\r\n");
        assert.ok(headerEnd > 0);
        const handshake = rawWs.subarray(0, headerEnd).toString("utf8");
        assert.match(handshake, /^HTTP\/1\.1 101 Switching Protocols/);

        const frame = rawWs.subarray(headerEnd + 4);
        assert.equal(frame[0], 0x81);
        assert.equal(frame[1], 127);
        const payloadLen = Number(frame.readBigUInt64BE(2));
        assert.ok(payloadLen >= 65_536);
        const decoded: unknown = JSON.parse(frame.subarray(10, 10 + payloadLen).toString("utf8"));
        assert.deepEqual(decoded, { data: largePayload });
        assert.equal(seenToken, "secret-ws");
        assert.equal(seenQuery, "alpha");
      } finally {
        await transport.stop(1000);
      }
    });

    void it("emits SSE heartbeats, cancels generator on client disconnect, and drains cleanly on stop()", async () => {
      const transport = new HttpTransportAdapter({
        host: "127.0.0.1",
        port: 0,
        sseHeartbeatMs: 25,
      });

      let cancelledCount = 0;
      let resolveCancelled: (() => void) | undefined;
      let waitCancelled = new Promise<void>((resolve) => {
        resolveCancelled = resolve;
      });

      transport.registerStreamRoute("sse", "/events", async function* (req) {
        try {
          yield { seq: 1 };
          await new Promise<void>((resolve) => {
            if (req.signal.aborted) {
              resolve();
              return;
            }
            req.signal.addEventListener(
              "abort",
              () => {
                resolve();
              },
              { once: true },
            );
          });
        } finally {
          cancelledCount += 1;
          resolveCancelled?.();
        }
      });

      try {
        const started = await transport.start();
        assert.equal(started.ok, true);
        const addr = transport.getAddress();
        assert.notEqual(addr, null);
        if (addr === null) {
          return;
        }

        // 1. Read data + heartbeat, then disconnect client and assert generator cancels.
        const received = await new Promise<string>((resolve, reject) => {
          let buf = "";
          const req = httpRequest(
            {
              host: "127.0.0.1",
              port: addr.port,
              method: "GET",
              path: "/events",
              headers: { accept: "text/event-stream" },
            },
            (res) => {
              res.on("data", (chunk: Buffer) => {
                buf += chunk.toString("utf8");
                if (buf.includes("data:") && buf.includes(": keepalive")) {
                  req.destroy();
                  resolve(buf);
                }
              });
            },
          );
          req.on("error", () => {
            // Expected on explicit client req.destroy().
          });
          req.on("close", () => {
            if (buf.includes("data:") && buf.includes(": keepalive")) {
              resolve(buf);
            }
          });
          setTimeout(() => {
            req.destroy();
            reject(new Error(`Timed out waiting for SSE heartbeat; received: ${buf}`));
          }, 2000).unref();
          req.end();
        });
        assert.ok(received.includes('data: {"seq":1}\n\n'));
        assert.ok(received.includes(": keepalive\n\n"));

        await waitCancelled;
        assert.equal(cancelledCount, 1);

        // 2. Open another SSE stream and verify transport.stop() aborts & drains cleanly.
        waitCancelled = new Promise<void>((resolve) => {
          resolveCancelled = resolve;
        });
        const activeReq = await new Promise<ReturnType<typeof httpRequest>>((resolve, reject) => {
          const req = httpRequest(
            {
              host: "127.0.0.1",
              port: addr.port,
              method: "GET",
              path: "/events",
              agent: false,
              headers: { accept: "text/event-stream", connection: "close" },
            },
            (res) => {
              res.once("data", () => {
                resolve(req);
              });
              res.on("end", () => {
                req.destroy();
              });
              res.resume();
            },
          );
          req.on("error", () => {
            // Expected when server stops and closes stream.
          });
          setTimeout(() => {
            req.destroy();
            reject(new Error("Timed out opening second SSE stream."));
          }, 2000).unref();
          req.end();
        });

        try {
          await transport.stop(1000);
          await waitCancelled;
          assert.equal(cancelledCount, 2);
        } finally {
          activeReq.destroy();
        }
      } finally {
        await transport.stop(500);
      }
    });
  });

  void describe("InMemoryDatabaseAdapter & InMemoryCacheAdapter", () => {
    void it("isolates concurrent transactions, discards savepoint-rolled-back outbox/hooks, enforces fencing tokens, and rejects soft-deleted updates", async () => {
      const db = new InMemoryDatabaseAdapter();
      try {
        // Concurrent tx rollback does NOT destroy committed tx.
        const tx1Res = await db.begin("readCommitted");
        const tx2Res = await db.begin("readCommitted");
        assert.equal(tx1Res.ok && tx2Res.ok, true);
        if (!tx1Res.ok || !tx2Res.ok) {
          return;
        }
        await db.insert(
          "items",
          { id: "i1", name: "committed", version: 1, deletedAt: null },
          { tx: tx1Res.value },
        );
        await db.insert(
          "items",
          { id: "i2", name: "rolled-back", version: 1, deletedAt: null },
          { tx: tx2Res.value },
        );
        assert.equal((await db.commit(tx1Res.value)).ok, true);
        assert.equal((await db.rollback(tx2Res.value)).ok, true);

        const r1 = await db.findById("items", "i1");
        const r2 = await db.findById("items", "i2");
        assert.equal(r1.ok && r1.value?.["name"], "committed");
        assert.equal(r2.ok && r2.value, null);

        // Savepoint rollback discards inner staged outbox and hooks.
        const tx3Res = await db.begin("readCommitted");
        assert.equal(tx3Res.ok, true);
        const tx3 = tx3Res.value;
        const ranHooks: string[] = [];
        tx3.stageOutboxMessage(makeOutboxMsg("out-outer", "orders.outer"));
        tx3.onCommit(() => {
          ranHooks.push("outer");
        });
        assert.equal((await db.savepoint(tx3, "sp1")).ok, true);
        await db.insert(
          "items",
          { id: "i-inner", name: "inner", version: 1, deletedAt: null },
          { tx: tx3 },
        );
        tx3.stageOutboxMessage(makeOutboxMsg("out-inner", "orders.inner"));
        tx3.onCommit(() => {
          ranHooks.push("inner");
        });
        assert.equal((await db.rollbackToSavepoint(tx3, "sp1")).ok, true);
        assert.deepEqual(
          tx3.getStagedOutboxMessages().map((m) => m.id),
          ["out-outer"],
        );
        assert.equal((await db.commit(tx3)).ok, true);
        assert.deepEqual(ranHooks, ["outer"]);
        const innerRow = await db.findById("items", "i-inner");
        assert.equal(innerRow.ok, true);
        assert.equal(innerRow.value, null);

        // Fencing token < lastSeen rejected, === lastSeen allowed.
        const f1 = await db.insert(
          "fenced",
          { id: "f1", version: 1, deletedAt: null },
          { fencingKey: "acct:1", fencingToken: 5 },
        );
        assert.equal(f1.ok, true);
        const fSame = await db.update(
          "fenced",
          "f1",
          { label: "same-token" },
          { fencingKey: "acct:1", fencingToken: 5 },
        );
        assert.equal(fSame.ok, true);
        const fStale = await db.update(
          "fenced",
          "f1",
          { label: "stale-token" },
          { fencingKey: "acct:1", fencingToken: 4 },
        );
        assert.equal(fStale.ok, false);
        assert.equal(fStale.error.code, "STALE_FENCING_TOKEN");

        // Soft-deleted row update rejected.
        assert.deepEqual(await db.softDelete("fenced", "f1", "2026-01-01T00:00:00.000Z"), ok(true));
        const updateDeleted = await db.update("fenced", "f1", { label: "after-delete" });
        assert.equal(updateDeleted.ok, false);
        assert.equal(updateDeleted.error.code, "RECORD_NOT_FOUND");
      } finally {
        await db.dispose();
      }
    });

    void it("checks lock expiry & fencingToken on renew/release and faults increment() on non-numeric or NaN", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const cache = new InMemoryCacheAdapter(clock);
      try {
        const lock1Res = await cache.acquire("res:1", { ownerId: "owner-1", ttlMs: 100 });
        assert.equal(lock1Res.ok, true);
        if (lock1Res.value === null) {
          assert.fail("Expected lock1 to be acquired");
        }
        const lock1 = lock1Res.value;
        assert.equal(lock1.fencingToken, 1);

        // Active owner can renew before expiry.
        assert.deepEqual(await lock1.renew(100), ok(true));

        // After expiry, renew fails and new owner can acquire with higher fencing token.
        clock.advanceBy(100);
        assert.deepEqual(await lock1.renew(100), ok(false));

        const lock2Res = await cache.acquire("res:1", { ownerId: "owner-2", ttlMs: 100 });
        assert.equal(lock2Res.ok, true);
        if (lock2Res.value === null) {
          assert.fail("Expected lock2 to be acquired");
        }
        const lock2 = lock2Res.value;
        assert.equal(lock2.fencingToken, 2);

        // Old owner release() must NOT delete owner-2's active lock.
        await lock1.release();
        const contended = await cache.acquire("res:1", { ownerId: "owner-3", ttlMs: 100 });
        assert.deepEqual(contended, ok(null));
        assert.deepEqual(await lock2.renew(100), ok(true));
        await lock2.release();

        // increment() faults on non-numeric value and NaN delta.
        await cache.set("str-key", "not-a-number");
        const nonNum = await cache.increment("str-key");
        assert.equal(nonNum.ok, false);
        assert.equal(nonNum.error.code, "NON_NUMERIC_VALUE");
        const nanDelta = await cache.increment("num-key", { delta: Number.NaN });
        assert.equal(nanDelta.ok, false);
        assert.equal(nanDelta.error.faultClass, "ValidationFault");
        assert.equal(nanDelta.error.code, "VALIDATION_FAILED");
      } finally {
        await cache.dispose();
      }
    });
  });

  void describe("InMemoryBroker, Bucket, Search & Secrets Adapters", () => {
    void it("isolates subscriber clones, replays DLQ by ID, and buffers on pause/resume", async () => {
      const broker = new InMemoryBrokerAdapter();
      try {
        const seenA: unknown[] = [];
        const seenB: unknown[] = [];
        broker.subscribe("orders.created", async (msg) => {
          if (typeof msg.payload === "object" && msg.payload !== null) {
            Reflect.set(msg.payload, "mutated", true);
          }
          seenA.push(msg.payload);
          await Promise.resolve();
          return ok(undefined);
        });
        broker.subscribe("orders.created", async (msg) => {
          seenB.push(msg.payload);
          await Promise.resolve();
          return ok(undefined);
        });

        await broker.publish(makeOutboxMsg("m1", "orders.created", { amount: 10 }));
        assert.deepEqual(seenA[0], { amount: 10, mutated: true });
        assert.deepEqual(seenB[0], { amount: 10 });

        // DLQ replay by ID.
        await broker.publishToDlq(makeOutboxMsg("dlq-1", "orders.created", { amount: 20 }), "boom");
        assert.deepEqual(await broker.replayDlq("missing-id"), ok(false));
        assert.deepEqual(await broker.replayDlq("dlq-1"), ok(true));
        assert.equal(seenB.length, 2);
        const remainingDlq = await broker.getDlqMessages();
        assert.equal(remainingDlq.ok, true);
        assert.equal(remainingDlq.value.length, 0);

        // Pause/resume buffering.
        broker.pauseConsumption();
        await broker.publish(makeOutboxMsg("m2", "orders.created", { amount: 30 }));
        assert.equal(seenB.length, 2);
        broker.resumeConsumption();
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 15);
        });
        assert.equal(seenB.length, 3);
        assert.deepEqual(seenB[2], { amount: 30 });
      } finally {
        await broker.dispose();
      }
    });

    void it("supports bucket versionId deletion/pagination, search value-only matching, and secrets expiresAtMs enforcement", async () => {
      const bucket = new InMemoryBucketAdapter();
      const search = new InMemorySearchAdapter();
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const secrets = new InMemorySecretsAdapter({}, clock);

      try {
        // Bucket versionId delete & pagination.
        const v1 = await bucket.putObject("assets", "docs/a.txt", new TextEncoder().encode("v1"));
        const v2 = await bucket.putObject("assets", "docs/a.txt", new TextEncoder().encode("v2"));
        await bucket.putObject("assets", "docs/b.txt", new TextEncoder().encode("b"));
        await bucket.putObject("assets", "docs/c.txt", new TextEncoder().encode("c"));
        assert.equal(v1.ok && v2.ok, true);
        if (v1.ok && v2.ok) {
          assert.deepEqual(
            await bucket.deleteObject("assets", "docs/a.txt", { versionId: v1.value.versionId }),
            ok(true),
          );
          const oldObj = await bucket.getObject("assets", "docs/a.txt", v1.value.versionId);
          assert.deepEqual(oldObj, ok(null));
          const latestObj = await bucket.getObject("assets", "docs/a.txt");
          assert.equal(latestObj.ok && latestObj.value?.versionId, v2.value.versionId);
        }
        const page1 = await bucket.listObjects("assets", "docs/", { limit: 2 });
        assert.deepEqual(page1, ok(["docs/a.txt", "docs/b.txt"]));
        const page2 = await bucket.listObjects("assets", "docs/", {
          cursor: "docs/b.txt",
          limit: 2,
        });
        assert.deepEqual(page2, ok(["docs/c.txt"]));

        // Search matches document field values only, NOT property keys.
        await search.indexDocument("catalog", "doc-1", { secretKeyName: "quantumWidget" });
        const keySearch = await search.search("catalog", { text: "secretKeyName" });
        assert.deepEqual(keySearch, ok([]));
        const valSearch = await search.search("catalog", { text: "quantumWidget" });
        assert.equal(valSearch.ok, true);
        assert.equal(valSearch.value.length, 1);

        // Secrets expiresAtMs enforcement.
        secrets.setSecret("db/pass", "s3cr3t", 500);
        assert.deepEqual(await secrets.getSecret("db/pass"), ok("s3cr3t"));
        const lease = await secrets.getLease("db/pass");
        assert.equal(lease.ok && lease.value.expiresAtMs, 1_700_000_000_500);

        clock.advanceBy(500);
        const expiredSecret = await secrets.getSecret("db/pass");
        assert.equal(expiredSecret.ok, false);
        assert.equal(expiredSecret.error.code, "SECRET_EXPIRED");
      } finally {
        await bucket.dispose();
        await search.dispose();
        await secrets.dispose();
      }
    });
  });

  void describe("PostgresAdapter, ValkeyAdapter, NatsBrokerAdapter & standardAdapters", () => {
    void it("compiles safe parameterized SQL and reports failover replica lag on PostgresAdapter", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const pg = new PostgresAdapter(
        {
          primaryUrl: "postgres://primary:5432/app",
          replicaUrls: ["postgres://rep1:5432/app"],
          maxReplicaLagMs: 100,
        },
        clock,
      );
      try {
        const sel = pg.compileSelectSql("orders", {
          tenantId: "t1",
          where: {
            deletedReason: null,
            amount: { gt: 10, lte: 100 },
            status: { in: ["open", "paid"] },
            note: { contains: "100%_off" },
          },
          orderBy: { field: "amount", direction: "desc" },
          limit: 25,
          cursor: "50",
        });
        assert.ok(sel.sql.includes(`"deleted_at" IS NULL`));
        assert.ok(sel.sql.includes(`"deletedReason" IS NULL`));
        assert.ok(sel.sql.includes(`"amount" > $2 AND "amount" <= $3`));
        assert.ok(sel.sql.includes(`"status" IN ($4, $5)`));
        assert.ok(sel.sql.includes(`"note" LIKE $6 ESCAPE '\\'`));
        assert.ok(sel.sql.includes(`ORDER BY "amount" DESC LIMIT $7 OFFSET $8`));
        assert.deepEqual(sel.params, ["t1", 10, 100, "open", "paid", "%100\\%\\_off%", 25, 50]);

        // Rejects SQL injection in table/column identifiers.
        assert.throws(() => pg.compileSelectSql("orders; DROP TABLE users"), TypeError);
        assert.throws(() => pg.compileSelectSql("orders", { where: { "id; --": "1" } }), TypeError);

        const ins = pg.compileInsertSql("orders", { id: "o1", amount: 42 });
        assert.equal(ins.sql, `INSERT INTO "orders" ("id", "amount") VALUES ($1, $2) RETURNING *`);
        assert.deepEqual(ins.params, ["o1", 42]);

        const upd = pg.compileUpdateSql(
          "orders",
          "o1",
          { status: "paid" },
          { tenantId: "t1", expectedVersion: 1 },
        );
        assert.ok(upd.sql.startsWith(`UPDATE "orders" SET "status" = $1 WHERE "id" = $2`));
        assert.throws(() => pg.compileUpdateSql("orders", "o1", { tenantId: "t2" }), TypeError);

        const softDel = pg.compileDeleteSql("orders", "o1", {
          tenantId: "t1",
          softDeleteAtIso: "2026-01-01T00:00:00.000Z",
        });
        assert.ok(softDel.sql.includes(`SET "deleted_at" = $1`));
        const hardDel = pg.compileDeleteSql("orders", "o1", { tenantId: "t1" });
        assert.equal(
          hardDel.sql,
          `DELETE FROM "orders" WHERE "id" = $1 AND "tenant_id" = $2 RETURNING *`,
        );

        // getReplicaLagMs delegates to failover router.
        pg.failover.reportReplicaLag("postgres://rep1:5432/app", 45);
        assert.equal(pg.getReplicaLagMs(), 45);
      } finally {
        await pg.dispose();
      }
    });

    void it("encodes RESP3 commands, builds Valkey Lua lock scripts, validates NATS TLS/subjects, and wires standardAdapters", async () => {
      assert.equal(
        ValkeyAdapter.encodeResp3Command(["SET", "k:é", "v"]),
        "*3\r\n$3\r\nSET\r\n$4\r\nk:é\r\n$1\r\nv\r\n",
      );
      assert.throws(() => ValkeyAdapter.encodeResp3Command([]), RangeError);

      const valkey = new ValkeyAdapter({ nodes: ["valkey://localhost:6379"], keyPrefix: "app:" });
      const releaseLua = valkey.buildLockReleaseScript("job:1", "worker-a", 7);
      assert.deepEqual(releaseLua.keys, ["app:job:1"]);
      assert.deepEqual(releaseLua.args, ["worker-a:7"]);
      assert.ok(releaseLua.script.includes('redis.call("DEL", KEYS[1])'));

      const renewLua = valkey.buildLockRenewScript("job:1", "worker-a", 7, 5000);
      assert.deepEqual(renewLua.args, ["worker-a:7", "5000"]);
      assert.ok(renewLua.script.includes('redis.call("PEXPIRE", KEYS[1], ARGV[2])'));
      assert.throws(() => ValkeyAdapter.buildLockRenewScript("k", "o", 1, 0), RangeError);

      // NATS TLS and subject validation.
      assert.throws(
        () =>
          new NatsBrokerAdapter({
            servers: ["nats://localhost:4222"],
            tls: { minVersion: "TLSv1.3", keyExchangeGroups: ["P-256"] },
          }),
        /Invalid NATS TLS configuration/,
      );
      assert.equal(
        NatsBrokerAdapter.validateSubject("orders.created", { allowWildcards: false }),
        true,
      );
      assert.equal(NatsBrokerAdapter.validateSubject("orders.*", { allowWildcards: false }), false);
      assert.equal(NatsBrokerAdapter.validateSubject("orders.>", { allowWildcards: true }), true);
      assert.equal(
        NatsBrokerAdapter.validateSubject("orders.>.bad", { allowWildcards: true }),
        false,
      );
      assert.equal(
        NatsBrokerAdapter.validateSubject("orders bad", { allowWildcards: true }),
        false,
      );

      const nats = new NatsBrokerAdapter({
        servers: ["nats://localhost:4222"],
        subjectPrefix: "svc.",
      });
      const badPub = await nats.publish(makeOutboxMsg("b1", "orders.*"));
      assert.equal(badPub.ok, false);
      assert.throws(
        () =>
          nats.subscribe("orders.>.invalid", async () => {
            await Promise.resolve();
            return ok(undefined);
          }),
        TypeError,
      );

      // standardAdapters config forwarding and NodePqcCryptoAdapter wiring.
      const pgFactory = standardAdapters.database["postgres"];
      if (pgFactory === undefined) {
        assert.fail("Expected postgres factory in standardAdapters");
      }
      const stdPg = pgFactory({
        primaryUrl: "postgres://db:5432/main",
        maxReplicaLagMs: 120,
        pool: { min: 1, max: 5 },
      });
      assert.ok(stdPg instanceof PostgresAdapter);
      assert.equal(stdPg.config.primaryUrl, "postgres://db:5432/main");
      assert.equal(stdPg.config.maxReplicaLagMs, 120);
      assert.equal(stdPg.config.pool?.max, 5);

      const valkeyFactory = standardAdapters.cache["valkey"];
      if (valkeyFactory === undefined) {
        assert.fail("Expected valkey factory in standardAdapters");
      }
      const stdValkey = valkeyFactory({ nodes: ["valkey://cache:6379"], keyPrefix: "prod:" });
      assert.ok(stdValkey instanceof ValkeyAdapter);
      assert.equal(stdValkey.config.keyPrefix, "prod:");

      const cryptoFactory = standardAdapters.crypto["kms-pqc"];
      if (cryptoFactory === undefined) {
        assert.fail("Expected kms-pqc factory in standardAdapters");
      }
      const stdCrypto = cryptoFactory({
        kmsBackend: "local",
        rootKeyId: "test-root",
        mode: "pqc-preferred",
        allowNode22Shim: true,
      });
      assert.ok(stdCrypto instanceof NodePqcCryptoAdapter);

      await valkey.dispose();
      await nats.dispose();
      await stdPg.dispose();
      await stdValkey.dispose();
    });
  });

  void describe("ConnectionPoolManager, ReplicaFailoverRouter, SchemaDriftGuard & DriverTelemetryScrubber", () => {
    void it("preserves createdAtMs, destroys stale credentials on release, blocks double-release, wakes waiters on create error, detects leaks, and drains dispose()", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      let seq = 0;
      const destroyed: number[] = [];
      let failNextCreate = false;
      const leaksDetected: number[] = [];

      const pool = new ConnectionPoolManager<{ readonly id: number; readonly cred: number }>({
        config: {
          min: 0,
          max: 1,
          acquireTimeoutMs: 500,
          maxLifetimeMs: 200,
          leakDetectionThresholdMs: 30,
        },
        clock,
        createConnection: async (cred) => {
          await Promise.resolve();
          if (failNextCreate) {
            failNextCreate = false;
            throw new Error("dial-failed");
          }
          seq += 1;
          return { id: seq, cred };
        },
        destroyConnection: async (conn) => {
          await Promise.resolve();
          destroyed.push(conn.id);
        },
        onLeakDetected: ({ connection }) => {
          leaksDetected.push(connection.id);
        },
      });

      try {
        // Acquire conn #1 at t=1000, release at t=1100, re-acquire at t=1150 (createdAtMs preserved).
        const c1Res = await pool.acquire();
        assert.equal(c1Res.ok, true);
        const c1 = c1Res.value;
        clock.advanceBy(100);
        pool.release(c1);
        // Double-release is a no-op and does not duplicate idle entries.
        pool.release(c1);
        assert.equal(pool.getMetrics().idle, 1);

        clock.advanceBy(50);
        const c1Again = await pool.acquire();
        assert.equal(c1Again.ok && c1Again.value.id, c1.id);

        // Advance past original maxLifetimeMs (1000 + 200 = 1200) -> release destroys c1.
        clock.advanceBy(60);
        pool.release(c1);
        await Promise.resolve();
        assert.ok(destroyed.includes(c1.id));

        // Credential rotation destroys checked-out stale connection on release().
        const c2Res = await pool.acquire();
        assert.equal(c2Res.ok, true);
        const c2 = c2Res.value;
        await pool.rotateCredentials();
        pool.release(c2);
        await Promise.resolve();
        assert.ok(destroyed.includes(c2.id));

        // destroy() on checked-out conn wakes waiter; create error wakes subsequent waiter.
        const c3Res = await pool.acquire();
        assert.equal(c3Res.ok, true);
        failNextCreate = true;
        const waiter1 = pool.acquire();
        const waiter2 = pool.acquire();
        await pool.destroy(c3Res.value);
        const w1Res = await waiter1;
        const w2Res = await waiter2;
        assert.equal(w1Res.ok, false);
        assert.equal(w2Res.ok, true);

        // Leak detection via detectLeaks() and timer callback.
        clock.advanceBy(40);
        assert.equal(pool.detectLeaks().length, 1);
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 45);
        });
        assert.ok(leaksDetected.includes(w2Res.value.id));

        // Draining dispose() waits for checked-out connection to be released.
        let disposed = false;
        const runDispose = async (): Promise<void> => {
          await pool.dispose(1000);
          disposed = true;
        };
        const disposePromise = runDispose();
        await Promise.resolve();
        assert.equal(disposed, false);
        pool.release(w2Res.value);
        await disposePromise;
        assert.equal(disposed, true);
        assert.ok(destroyed.includes(w2Res.value.id));
      } finally {
        await pool.dispose(100);
      }
    });

    void it("recovers half-open replicas after cooldown and reports Infinity lag on total outage", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const router = new ReplicaFailoverRouter({
        primaryUrl: "postgres://primary",
        replicaUrls: ["postgres://rep-1"],
        errorThreshold: 2,
        cooldownMs: 500,
        clock,
      });

      assert.equal(router.selectEndpoint(true), "postgres://rep-1");
      router.reportReplicaError("postgres://rep-1");
      router.reportReplicaError("postgres://rep-1");

      // Total outage: routes to primary and reports Infinity lag.
      assert.equal(router.selectEndpoint(true), "postgres://primary");
      assert.equal(router.getMaxObservedLagMs(), Number.POSITIVE_INFINITY);

      // After cooldown, allows exactly one half-open probe; concurrent callers go to primary.
      clock.advanceBy(500);
      assert.equal(router.selectEndpoint(true), "postgres://rep-1");
      assert.equal(router.selectEndpoint(true), "postgres://primary");

      // Failed probe re-opens cooldown; after second cooldown, success restores healthy.
      router.reportReplicaError("postgres://rep-1");
      assert.equal(router.selectEndpoint(true), "postgres://primary");

      clock.advanceBy(500);
      assert.equal(router.selectEndpoint(true), "postgres://rep-1");
      router.reportReplicaSuccess("postgres://rep-1");
      assert.equal(router.getMaxObservedLagMs(), 0);
      assert.equal(router.selectEndpoint(true), "postgres://rep-1");
    });

    void it("detects missing/modified/extra migrations and normalizes CRLF checksums", () => {
      const lfHash = SchemaDriftGuard.computeChecksum("CREATE TABLE a (id INT);\n");
      const crlfHash = SchemaDriftGuard.computeChecksum("  CREATE TABLE a (id INT);\r\n ");
      assert.equal(lfHash, crlfHash);

      const expected = { "001": lfHash, "002": "hash-2" };
      const actual = { "001": "tampered", "003": "extra-hash" };
      const failed = SchemaDriftGuard.verify(expected, actual);
      assert.equal(failed.ok, false);
      assert.equal(failed.error.code, "SCHEMA_DRIFT_DETECTED");
      const details = failed.error.details;
      if (details === undefined) {
        assert.fail("Expected schema drift details");
      }
      assert.deepEqual(details["missing"], ["002"]);
      assert.deepEqual(details["unexpected"], ["003"]);
      assert.deepEqual(details["modified"], [
        { version: "001", expected: lfHash, actual: "tampered" },
      ]);

      const allowExtra = SchemaDriftGuard.verify(
        { "001": lfHash },
        { "001": lfHash, "002": "extra" },
        { allowExtraMigrations: true },
      );
      assert.equal(allowExtra.ok, true);
    });

    void it("scrubs escaped quotes, dollar-quoted SQL, DSNs, and classifies vendor errors via error.cause", () => {
      const scrubbed = DriverTelemetryScrubber.scrubSql(
        `SELECT "user_email" FROM "users" WHERE bio = 'O''Brien\\'s' AND note = $tag$secret$$val$tag$ AND ssn = 123456789 -- comment`,
      );
      assert.ok(scrubbed.includes(`"user_email"`));
      assert.ok(scrubbed.includes(`bio = '[REDACTED_PARAM]'`));
      assert.ok(scrubbed.includes(`note = '[REDACTED_PARAM]'`));
      assert.ok(scrubbed.includes(`ssn = [REDACTED_NUM]`));
      assert.ok(scrubbed.includes(`-- [REDACTED_COMMENT]`));
      assert.equal(scrubbed.includes("Brien"), false);
      assert.equal(scrubbed.includes("secret"), false);

      const scrubbedUri = DriverTelemetryScrubber.scrubDsn(
        "postgres://admin:supersecret@db.internal:5432/app?sslmode=require&token=tok123#frag",
      );
      assert.equal(
        scrubbedUri,
        "postgres://admin:[REDACTED]@db.internal:5432/app?sslmode=require&token=[REDACTED]#[REDACTED]",
      );
      const scrubbedLibpq = DriverTelemetryScrubber.scrubDsn(
        "host=db.internal user=admin password='my\\'pass' sslmode=require",
      );
      assert.equal(scrubbedLibpq.includes("my"), false);
      assert.ok(scrubbedLibpq.includes("password=[REDACTED]"));

      // Classify wrapped vendor errors through error.cause chain.
      const pgUnique = new Error("query failed", { cause: { code: "23505" } });
      assert.equal(
        DriverTelemetryScrubber.classifyVendorError(pgUnique).code,
        "UNIQUE_CONSTRAINT_VIOLATION",
      );

      const netCause = new Error("outer", {
        cause: new Error("mid", { cause: { code: "ECONNRESET" } }),
      });
      const netFault = DriverTelemetryScrubber.classifyVendorError(netCause);
      assert.equal(netFault.code, "TRANSIENT_NETWORK_ERROR");
      assert.equal(netFault.retryable, true);

      const valkeyRo = new Error("cache write failed", {
        cause: { message: "READONLY You can't write" },
      });
      assert.equal(DriverTelemetryScrubber.classifyVendorError(valkeyRo).code, "VALKEY_READONLY");

      const natsAuth = new Error("publish failed", { cause: { code: "AUTHORIZATION_VIOLATION" } });
      assert.equal(
        DriverTelemetryScrubber.classifyVendorError(natsAuth).code,
        "BROKER_AUTH_FAILED",
      );
    });
  });
});
