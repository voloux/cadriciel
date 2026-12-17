import { createHash } from "node:crypto";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { URL } from "node:url";
import { promisify } from "node:util";
import { brotliCompress, gzip } from "node:zlib";

import { PqcRuntimeInspector } from "../../crypto/index.js";
import { err, internalFault, ok } from "../../result-pipeline/index.js";

import type { IncomingMessage, Server as HttpServer, ServerResponse } from "node:http";
import type { Server as HttpsServer } from "node:https";
import type { Duplex } from "node:stream";

import type {
  AdapterCapabilities,
  RouteHandler,
  StreamRouteHandler,
  TransportPort,
  TransportRequest,
  TransportResponse,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { HttpTransportConfig } from "../types/http_transport_config.js";

export class HttpTransportAdapter implements TransportPort {
  static readonly #WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
  static readonly #DEFAULT_HEADERS_TIMEOUT_MS = 15_000;
  static readonly #DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
  static readonly #DEFAULT_KEEP_ALIVE_TIMEOUT_MS = 5000;
  static readonly #DEFAULT_MAX_WS_PAYLOAD_BYTES = 1_048_576;
  static readonly #brotliAsync = promisify(brotliCompress);
  static readonly #gzipAsync = promisify(gzip);

  readonly name = "http-transport";
  readonly capabilities: AdapterCapabilities = Object.freeze({ tls13HybridPqc: true });

  readonly #config: HttpTransportConfig;
  readonly #routes: Array<{
    readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
    readonly method: string;
    readonly path: string;
    readonly segments: readonly string[];
    readonly handler: RouteHandler;
  }> = [];
  readonly #streamRoutes: Array<{
    readonly protocol: "ws" | "sse";
    readonly path: string;
    readonly segments: readonly string[];
    readonly handler: StreamRouteHandler;
  }> = [];
  readonly #activeWebSockets = new Set<Duplex>();
  readonly #activeSseControllers = new Set<AbortController>();
  readonly #inFlightPromises = new Map<number, Promise<void>>();
  #activeConcurrency = 0;
  #reqSeq = 0;
  #server: HttpServer | HttpsServer | null = null;
  #ready = false;
  #boundAddress: { readonly host: string; readonly port: number } | null = null;

  constructor(config: HttpTransportConfig) {
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        minVersion: config.tls.minVersion,
        ...(config.tls.keyExchangeGroups === undefined
          ? {}
          : { keyExchangeGroups: config.tls.keyExchangeGroups }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid HTTP TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    this.#config = config;
  }

  get config(): HttpTransportConfig {
    return this.#config;
  }

  registerRoute(
    protocol: "http" | "ws" | "sse" | "grpc" | "event",
    method: string,
    path: string,
    handler: RouteHandler,
  ): void {
    this.#routes.push({
      protocol,
      method: method.toUpperCase(),
      path,
      segments: path.split("/").filter((part) => part.length > 0),
      handler,
    });
    this.#routes.sort((left, right) =>
      HttpTransportAdapter.#compareRouteSpecificity(left.segments, right.segments),
    );
  }

  registerStreamRoute(protocol: "ws" | "sse", path: string, handler: StreamRouteHandler): void {
    this.#streamRoutes.push({
      protocol,
      path,
      segments: path.split("/").filter((part) => part.length > 0),
      handler,
    });
    this.#streamRoutes.sort((left, right) =>
      HttpTransportAdapter.#compareRouteSpecificity(left.segments, right.segments),
    );
  }

  setReadiness(ready: boolean): void {
    this.#ready = ready;
  }

  getAddress(): { readonly host: string; readonly port: number } | null {
    return this.#boundAddress;
  }

  async start(): Promise<Result<void, PlatformFault>> {
    if (this.#server !== null) {
      return ok(undefined);
    }

    if (this.#config.tls !== undefined) {
      if (
        typeof this.#config.tls.certPem !== "string" ||
        this.#config.tls.certPem.length === 0 ||
        typeof this.#config.tls.keyPem !== "string" ||
        this.#config.tls.keyPem.length === 0
      ) {
        return err(
          internalFault(
            undefined,
            "TLS is configured without resolved certPem and keyPem; refusing to start plaintext HTTP.",
          ),
        );
      }
    }

    const maxHeaderSize = this.#config.limits?.maxHeaderBytes ?? 32_768;
    const onRequest = (req: IncomingMessage, res: ServerResponse): void => {
      this.#reqSeq += 1;
      const reqId = this.#reqSeq;
      const run = async (): Promise<void> => {
        try {
          await this.#handleHttpRequest(req, res);
        } catch {
          HttpTransportAdapter.#writeSanitizedProblem(
            res,
            500,
            "internal_error",
            "Internal Server Error",
            "An unexpected internal error occurred.",
            "INTERNAL_ERROR",
            "InternalFault",
            false,
          );
        } finally {
          this.#inFlightPromises.delete(reqId);
        }
      };
      this.#inFlightPromises.set(reqId, run());
    };

    if (this.#config.tls !== undefined) {
      this.#server = createHttpsServer(
        {
          minVersion: "TLSv1.3",
          cert: this.#config.tls.certPem,
          key: this.#config.tls.keyPem,
          maxHeaderSize,
        },
        onRequest,
      );
    } else {
      this.#server = createHttpServer({ maxHeaderSize }, onRequest);
    }

    const headersTimeoutMs =
      this.#config.headersTimeoutMs ??
      this.#config.timeouts?.headersTimeoutMs ??
      HttpTransportAdapter.#DEFAULT_HEADERS_TIMEOUT_MS;
    const requestTimeoutMs =
      this.#config.requestTimeoutMs ??
      this.#config.timeouts?.requestTimeoutMs ??
      HttpTransportAdapter.#DEFAULT_REQUEST_TIMEOUT_MS;
    const keepAliveTimeoutMs =
      this.#config.keepAliveTimeoutMs ??
      this.#config.timeouts?.keepAliveTimeoutMs ??
      HttpTransportAdapter.#DEFAULT_KEEP_ALIVE_TIMEOUT_MS;
    const maxRequestsPerSocket =
      this.#config.maxRequestsPerSocket ?? this.#config.limits?.maxRequestsPerSocket;

    this.#server.headersTimeout = headersTimeoutMs;
    this.#server.requestTimeout = requestTimeoutMs;
    this.#server.keepAliveTimeout = keepAliveTimeoutMs;
    if (maxRequestsPerSocket !== undefined && Number.isFinite(maxRequestsPerSocket)) {
      this.#server.maxRequestsPerSocket = Math.max(0, Math.floor(maxRequestsPerSocket));
    }

    this.#server.on("upgrade", (req: IncomingMessage, socket: Duplex) => {
      socket.on("error", () => {
        this.#activeWebSockets.delete(socket);
        socket.destroy();
      });
      this.#reqSeq += 1;
      const upgradeId = this.#reqSeq;
      const runUpgrade = async (): Promise<void> => {
        try {
          await this.#handleWebSocketUpgrade(req, socket);
        } catch {
          if (!socket.destroyed) {
            socket.destroy();
          }
        } finally {
          this.#inFlightPromises.delete(upgradeId);
        }
      };
      this.#inFlightPromises.set(upgradeId, runUpgrade());
    });

    const host = this.#config.host ?? "127.0.0.1";
    try {
      await new Promise<void>((resolve, reject) => {
        const srv = this.#server;
        if (srv === null) {
          reject(new Error("HTTP server was not created."));
          return;
        }
        srv.once("error", reject);
        srv.listen(this.#config.port, host, () => {
          srv.off("error", reject);
          const addr = srv.address();
          if (addr !== null && typeof addr === "object") {
            this.#boundAddress = { host: addr.address, port: addr.port };
          }
          resolve();
        });
      });
      this.#ready = true;
      return ok(undefined);
    } catch {
      const failedServer = this.#server;
      this.#server = null;
      this.#boundAddress = null;
      this.#ready = false;
      try {
        failedServer.close();
      } catch {
        // Ignore close errors on an unbound server.
      }
      return err(internalFault(undefined, "Failed to bind HTTP transport listener."));
    }
  }

  async stop(graceMs = 25_000): Promise<void> {
    this.#ready = false;

    for (const sseController of this.#activeSseControllers) {
      sseController.abort();
    }
    this.#activeSseControllers.clear();

    for (const wsSocket of this.#activeWebSockets) {
      try {
        if (!wsSocket.destroyed) {
          wsSocket.write(HttpTransportAdapter.#encodeWebSocketClose(1001));
          wsSocket.end();
        }
      } catch {
        wsSocket.destroy();
      }
    }
    this.#activeWebSockets.clear();

    const server = this.#server;
    if (server === null) {
      this.#boundAddress = null;
      return;
    }
    this.#server = null;

    const closePromise = new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
    server.closeIdleConnections();

    const drainInFlight = async (): Promise<void> => {
      await Promise.allSettled(this.#inFlightPromises.values());
    };
    const drainPromise = drainInFlight();
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<boolean>((resolve) => {
      graceTimer = setTimeout(() => {
        resolve(true);
      }, graceMs);
      graceTimer.unref();
    });
    const waitSettled = async (): Promise<boolean> => {
      await Promise.allSettled([closePromise, drainPromise]);
      return false;
    };
    const timedOut = await Promise.race([waitSettled(), timeoutPromise]);
    if (graceTimer !== undefined) {
      clearTimeout(graceTimer);
    }
    if (timedOut) {
      server.closeAllConnections();
    }
    this.#boundAddress = null;
  }

  async dispatch(request: TransportRequest): Promise<TransportResponse> {
    const upperMethod = request.method.toUpperCase();
    if (request.path === "/livez") {
      if (upperMethod !== "GET" && upperMethod !== "HEAD") {
        return {
          statusCode: 405,
          headers: { "content-type": "application/problem+json", allow: "GET, HEAD" },
          body: {
            type: "https://voloux.dev/problems/method_not_allowed",
            title: "Method Not Allowed",
            status: 405,
            detail: "Only GET and HEAD methods are allowed on this endpoint.",
            code: "METHOD_NOT_ALLOWED",
            faultClass: "ValidationFault",
            retryable: false,
          },
        };
      }
      return {
        statusCode: 200,
        headers: { "content-type": "application/json" },
        body: { status: "live" },
      };
    }
    if (request.path === "/readyz") {
      if (upperMethod !== "GET" && upperMethod !== "HEAD") {
        return {
          statusCode: 405,
          headers: { "content-type": "application/problem+json", allow: "GET, HEAD" },
          body: {
            type: "https://voloux.dev/problems/method_not_allowed",
            title: "Method Not Allowed",
            status: 405,
            detail: "Only GET and HEAD methods are allowed on this endpoint.",
            code: "METHOD_NOT_ALLOWED",
            faultClass: "ValidationFault",
            retryable: false,
          },
        };
      }
      return {
        statusCode: this.#ready ? 200 : 503,
        headers: { "content-type": "application/json" },
        body: { status: this.#ready ? "ready" : "draining" },
      };
    }

    const reqSegments = request.path.split("/").filter((part) => part.length > 0);
    for (const route of this.#routes) {
      if (route.protocol !== request.protocol) {
        continue;
      }
      if (request.protocol === "http" && route.method !== upperMethod) {
        continue;
      }
      const match = HttpTransportAdapter.#matchPath(route.segments, reqSegments);
      if (match.kind === "bad-encoding") {
        return {
          statusCode: 400,
          headers: { "content-type": "application/problem+json" },
          body: {
            type: "https://voloux.dev/problems/invalid_path_encoding",
            title: "Bad Request",
            status: 400,
            detail: "Malformed percent-encoding in request path.",
            code: "INVALID_PATH_ENCODING",
            faultClass: "ValidationFault",
            retryable: false,
          },
        };
      }
      if (match.kind === "match") {
        const mergedParams = HttpTransportAdapter.#mergeNullProto(match.params, request.params);
        return route.handler({ ...request, params: mergedParams });
      }
    }
    return {
      statusCode: 404,
      headers: { "content-type": "application/problem+json" },
      body: {
        type: "https://voloux.dev/problems/not_found",
        title: "Not Found",
        status: 404,
        detail: "The requested route was not found.",
        code: "NOT_FOUND",
        faultClass: "ValidationFault",
        retryable: false,
      },
    };
  }

  async #handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const maxConcurrency = this.#config.limits?.maxConcurrency;
    if (
      maxConcurrency !== undefined &&
      Number.isFinite(maxConcurrency) &&
      this.#activeConcurrency >= maxConcurrency
    ) {
      HttpTransportAdapter.#writeSanitizedProblem(
        res,
        503,
        "concurrency_limit_exceeded",
        "Service Unavailable",
        "Server concurrency ceiling reached; retry shortly.",
        "CONCURRENCY_LIMIT_EXCEEDED",
        "TransientInfrastructureFault",
        true,
        { "retry-after": "1" },
      );
      return;
    }

    this.#activeConcurrency += 1;
    try {
      await this.#handleHttpRequestInner(req, res);
    } finally {
      this.#activeConcurrency = Math.max(0, this.#activeConcurrency - 1);
    }
  }

  async #handleHttpRequestInner(req: IncomingMessage, res: ServerResponse): Promise<void> {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(req.url ?? "/", "http://localhost");
    } catch {
      HttpTransportAdapter.#writeSanitizedProblem(
        res,
        400,
        "invalid_request_uri",
        "Bad Request",
        "Malformed request URL.",
        "INVALID_REQUEST_URI",
        "ValidationFault",
        false,
      );
      return;
    }

    const pathname = parsedUrl.pathname;
    const method = (req.method ?? "GET").toUpperCase();
    const headers = HttpTransportAdapter.#extractHeaders(req);
    const query = HttpTransportAdapter.#extractQuery(parsedUrl);

    const abortController = new AbortController();
    req.on("aborted", () => {
      abortController.abort();
    });
    res.on("close", () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    // SSE stream route check
    const reqSegments = pathname.split("/").filter((part) => part.length > 0);
    if (headers["accept"]?.includes("text/event-stream") === true) {
      let matchedSse:
        | { readonly handler: StreamRouteHandler; readonly params: Record<string, string> }
        | undefined;
      for (const streamRoute of this.#streamRoutes) {
        if (streamRoute.protocol !== "sse") {
          continue;
        }
        const match = HttpTransportAdapter.#matchPath(streamRoute.segments, reqSegments);
        if (match.kind === "bad-encoding") {
          HttpTransportAdapter.#writeSanitizedProblem(
            res,
            400,
            "invalid_path_encoding",
            "Bad Request",
            "Malformed percent-encoding in request path.",
            "INVALID_PATH_ENCODING",
            "ValidationFault",
            false,
          );
          return;
        }
        if (match.kind === "match") {
          matchedSse = { handler: streamRoute.handler, params: match.params };
          break;
        }
      }
      if (matchedSse !== undefined) {
        this.#activeSseControllers.add(abortController);
        const heartbeatMs = this.#config.sseHeartbeatMs;
        let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
        try {
          res.writeHead(200, {
            "content-type": "text/event-stream; charset=utf-8",
            "cache-control": "no-cache",
            connection: "keep-alive",
            "x-accel-buffering": "no",
          });
          if (heartbeatMs !== undefined && Number.isFinite(heartbeatMs) && heartbeatMs > 0) {
            heartbeatTimer = setInterval(() => {
              if (!abortController.signal.aborted && !res.writableEnded && !res.destroyed) {
                res.write(": keepalive\n\n");
              }
            }, heartbeatMs);
            heartbeatTimer.unref();
          }
          const stream = matchedSse.handler({
            protocol: "sse",
            method,
            path: pathname,
            headers,
            query,
            params: matchedSse.params,
            body: undefined,
            rawBodyBytes: 0,
            remoteIp: req.socket.remoteAddress ?? "127.0.0.1",
            signal: abortController.signal,
          });
          await HttpTransportAdapter.#pumpAsyncIterable(
            stream,
            (eventPayload) => {
              if (!res.writableEnded && !res.destroyed) {
                res.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
              }
            },
            abortController.signal,
          );
          if (!res.writableEnded && !res.destroyed) {
            res.end();
          }
        } finally {
          if (heartbeatTimer !== undefined) {
            clearInterval(heartbeatTimer);
          }
          this.#activeSseControllers.delete(abortController);
        }
        return;
      }
    }

    const maxBodyBytes = this.#config.limits?.maxBodyBytes ?? 1_048_576;
    const rawContentLength = headers["content-length"];
    if (rawContentLength !== undefined) {
      const declaredLength = Number(rawContentLength);
      if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
        req.pause();
        HttpTransportAdapter.#writeSanitizedProblem(
          res,
          413,
          "payload_too_large",
          "Payload Too Large",
          "Payload exceeds configured byte ceiling.",
          "PAYLOAD_TOO_LARGE",
          "ValidationFault",
          false,
          { connection: "close" },
          () => {
            req.destroy();
          },
        );
        return;
      }
    }

    const bodyRead = await HttpTransportAdapter.#readBody(req, maxBodyBytes);
    if (bodyRead.tooLarge) {
      HttpTransportAdapter.#writeSanitizedProblem(
        res,
        413,
        "payload_too_large",
        "Payload Too Large",
        "Payload exceeds configured byte ceiling.",
        "PAYLOAD_TOO_LARGE",
        "ValidationFault",
        false,
        { connection: "close" },
        () => {
          req.destroy();
        },
      );
      return;
    }
    if (bodyRead.aborted) {
      return;
    }

    let parsedBody: unknown = undefined;
    if (bodyRead.bytes.byteLength > 0) {
      try {
        parsedBody = JSON.parse(bodyRead.bytes.toString("utf8"));
      } catch {
        HttpTransportAdapter.#writeSanitizedProblem(
          res,
          400,
          "invalid_json",
          "ValidationFault",
          "Malformed JSON request body.",
          "INVALID_JSON",
          "ValidationFault",
          false,
        );
        return;
      }
    }

    const response = await this.dispatch({
      protocol: "http",
      method,
      path: pathname,
      headers,
      query,
      params: HttpTransportAdapter.#createNullProtoRecord(),
      body: parsedBody,
      rawBodyBytes: bodyRead.bytes.byteLength,
      remoteIp: req.socket.remoteAddress ?? "127.0.0.1",
      signal: abortController.signal,
    });

    if (res.writableEnded || res.destroyed) {
      return;
    }

    const outHeaders: Record<string, string> = { ...response.headers };
    if (response.statusCode === 204 || response.statusCode === 304) {
      delete outHeaders["content-length"];
      delete outHeaders["content-encoding"];
      res.writeHead(response.statusCode, outHeaders);
      res.end();
      return;
    }

    const serialized = Buffer.from(JSON.stringify(response.body ?? null), "utf8");
    let payloadBuf: Buffer = serialized;
    const hasAlreadyEncoded = Object.keys(outHeaders).some(
      (k) => k.toLowerCase() === "content-encoding",
    );
    const hasBreachSensitiveHeader =
      headers["authorization"] !== undefined || headers["cookie"] !== undefined;

    if (serialized.length >= 512 && !hasBreachSensitiveHeader && !hasAlreadyEncoded) {
      const varyUpdate = HttpTransportAdapter.#computeVaryHeader(outHeaders, "Accept-Encoding");
      outHeaders[varyUpdate.key] = varyUpdate.value;
      const chosenEncoding = HttpTransportAdapter.#negotiateEncoding(
        headers["accept-encoding"] ?? "",
      );
      if (chosenEncoding === "br") {
        payloadBuf = await HttpTransportAdapter.#brotliAsync(serialized);
        outHeaders["content-encoding"] = "br";
      } else if (chosenEncoding === "gzip") {
        payloadBuf = await HttpTransportAdapter.#gzipAsync(serialized);
        outHeaders["content-encoding"] = "gzip";
      }
    }

    if (HttpTransportAdapter.#isResponseClosed(res)) {
      return;
    }
    outHeaders["content-length"] = String(payloadBuf.length);
    res.writeHead(response.statusCode, outHeaders);
    if (method === "HEAD") {
      res.end();
      return;
    }
    res.end(payloadBuf);
  }

  async #handleWebSocketUpgrade(req: IncomingMessage, socket: Duplex): Promise<void> {
    const headers = HttpTransportAdapter.#extractHeaders(req);
    const upgradeHeader = headers["upgrade"]?.toLowerCase();
    const wsVersion = headers["sec-websocket-version"];
    const wsKey = headers["sec-websocket-key"];

    if (
      upgradeHeader !== "websocket" ||
      wsVersion !== "13" ||
      wsKey === undefined ||
      wsKey.trim().length === 0
    ) {
      HttpTransportAdapter.#rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    if (this.#config.allowedWsOrigins !== undefined) {
      const origin = headers["origin"];
      if (origin === undefined || !this.#config.allowedWsOrigins.includes(origin)) {
        HttpTransportAdapter.#rejectUpgrade(socket, 403, "Forbidden");
        return;
      }
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(req.url ?? "/", "http://localhost");
    } catch {
      HttpTransportAdapter.#rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    const query = HttpTransportAdapter.#extractQuery(parsedUrl);
    const reqSegments = parsedUrl.pathname.split("/").filter((part) => part.length > 0);
    let matchedWs:
      | { readonly handler: StreamRouteHandler; readonly params: Record<string, string> }
      | undefined;
    for (const streamRoute of this.#streamRoutes) {
      if (streamRoute.protocol !== "ws") {
        continue;
      }
      const match = HttpTransportAdapter.#matchPath(streamRoute.segments, reqSegments);
      if (match.kind === "bad-encoding") {
        HttpTransportAdapter.#rejectUpgrade(socket, 400, "Bad Request");
        return;
      }
      if (match.kind === "match") {
        matchedWs = { handler: streamRoute.handler, params: match.params };
        break;
      }
    }

    if (matchedWs === undefined) {
      HttpTransportAdapter.#rejectUpgrade(socket, 404, "Not Found");
      return;
    }

    const acceptKey = createHash("sha1")
      .update(`${wsKey.trim()}${HttpTransportAdapter.#WS_MAGIC_GUID}`)
      .digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${acceptKey}`,
        "",
        "",
      ].join("\r\n"),
    );

    const maxWsPayloadBytes =
      this.#config.maxWebSocketPayloadBytes ??
      this.#config.limits?.maxWebSocketPayloadBytes ??
      HttpTransportAdapter.#DEFAULT_MAX_WS_PAYLOAD_BYTES;

    this.#activeWebSockets.add(socket);
    const abortController = new AbortController();
    socket.on("close", () => {
      this.#activeWebSockets.delete(socket);
      abortController.abort();
    });
    socket.on("data", (chunk: Buffer) => {
      if (chunk.length < 2) {
        return;
      }
      const opcode = (chunk[0] ?? 0) % 16;
      if (opcode === 0x08) {
        abortController.abort();
        return;
      }
      const lenByte = (chunk[1] ?? 0) % 128;
      let payloadLen = lenByte;
      if (lenByte === 126 && chunk.length >= 4) {
        payloadLen = chunk.readUInt16BE(2);
      } else if (lenByte === 127 && chunk.length >= 10) {
        const bigLen = chunk.readBigUInt64BE(2);
        payloadLen =
          bigLen > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(bigLen);
      }
      if (payloadLen > maxWsPayloadBytes) {
        abortController.abort();
        if (!socket.destroyed) {
          socket.write(HttpTransportAdapter.#encodeWebSocketClose(1009));
          socket.end();
        }
      }
    });

    try {
      const stream = matchedWs.handler({
        protocol: "ws",
        method: "WS",
        path: parsedUrl.pathname,
        headers,
        query,
        params: matchedWs.params,
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: req.socket.remoteAddress ?? "127.0.0.1",
        signal: abortController.signal,
      });
      const wsState = { payloadTooLarge: false };
      await HttpTransportAdapter.#pumpAsyncIterable(
        stream,
        (framePayload) => {
          if (socket.destroyed || abortController.signal.aborted) {
            return;
          }
          const serialized = JSON.stringify(framePayload);
          if (Buffer.byteLength(serialized, "utf8") > maxWsPayloadBytes) {
            wsState.payloadTooLarge = true;
            abortController.abort();
            return;
          }
          socket.write(HttpTransportAdapter.#encodeWebSocketText(serialized));
        },
        abortController.signal,
      );
      if (!socket.destroyed) {
        socket.write(
          HttpTransportAdapter.#encodeWebSocketClose(wsState.payloadTooLarge ? 1009 : 1000),
        );
        socket.end();
      }
    } catch {
      if (!socket.destroyed) {
        try {
          socket.write(HttpTransportAdapter.#encodeWebSocketClose(1011));
          socket.end();
        } catch {
          socket.destroy();
        }
      }
    } finally {
      this.#activeWebSockets.delete(socket);
    }
  }

  static async #pumpAsyncIterable(
    iterable: AsyncIterable<unknown>,
    onChunk: (chunk: unknown) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const iterator = iterable[Symbol.asyncIterator]();
    let removeAbortListener: (() => void) | undefined;
    const abortPromise = new Promise<{ readonly aborted: true }>((resolve) => {
      if (signal.aborted) {
        resolve({ aborted: true });
        return;
      }
      const onAbort = (): void => {
        resolve({ aborted: true });
      };
      signal.addEventListener("abort", onAbort, { once: true });
      removeAbortListener = () => {
        signal.removeEventListener("abort", onAbort);
      };
    });

    const pullNext = async (): Promise<{
      readonly aborted: false;
      readonly result: IteratorResult<unknown>;
    }> => ({ aborted: false, result: await iterator.next() });

    const triggerReturn = (): void => {
      if (typeof iterator.return === "function") {
        void HttpTransportAdapter.#swallowPending(iterator.return());
      }
    };

    const step = async (): Promise<void> => {
      if (HttpTransportAdapter.#isSignalAborted(signal)) {
        triggerReturn();
        return;
      }
      const nextPromise = pullNext();
      const outcome = await Promise.race([nextPromise, abortPromise]);
      if (outcome.aborted) {
        void HttpTransportAdapter.#swallowPending(nextPromise);
        triggerReturn();
        return;
      }
      if (outcome.result.done === true) {
        return;
      }
      if (HttpTransportAdapter.#isSignalAborted(signal)) {
        triggerReturn();
        return;
      }
      onChunk(outcome.result.value);
      return step();
    };

    try {
      await step();
    } finally {
      removeAbortListener?.();
    }
  }

  static #encodeWebSocketText(text: string): Buffer {
    const payload = Buffer.from(text, "utf8");
    if (payload.length < 126) {
      const header = Buffer.from([129, payload.length]);
      return Buffer.concat([header, payload]);
    }
    if (payload.length <= 65_535) {
      const header = Buffer.alloc(4);
      header.writeUInt8(129, 0);
      header.writeUInt8(126, 1);
      header.writeUInt16BE(payload.length, 2);
      return Buffer.concat([header, payload]);
    }
    const header = Buffer.alloc(10);
    header.writeUInt8(129, 0);
    header.writeUInt8(127, 1);
    header.writeBigUInt64BE(BigInt(payload.length), 2);
    return Buffer.concat([header, payload]);
  }

  static #encodeWebSocketClose(code: number): Buffer {
    const frame = Buffer.alloc(4);
    frame.writeUInt8(136, 0);
    frame.writeUInt8(2, 1);
    frame.writeUInt16BE(code, 2);
    return frame;
  }

  static xorMaskBytes(payload: Uint8Array, maskKey: Uint8Array): Uint8Array {
    const out = new Uint8Array(payload.length);
    for (let index = 0; index < payload.length; index += 1) {
      const left = payload[index] ?? 0;
      const right = maskKey[index % 4] ?? 0;
      out[index] = HttpTransportAdapter.#xorByte(left, right);
    }
    return out;
  }

  static #xorByte(left: number, right: number): number {
    let result = 0;
    let factor = 1;
    let a = left;
    let b = right;
    for (let bit = 0; bit < 8; bit += 1) {
      if (a % 2 !== b % 2) {
        result += factor;
      }
      a = Math.floor(a / 2);
      b = Math.floor(b / 2);
      factor *= 2;
    }
    return result;
  }

  static async #readBody(
    req: IncomingMessage,
    maxBytes: number,
  ): Promise<{ readonly bytes: Buffer; readonly tooLarge: boolean; readonly aborted: boolean }> {
    if (req.destroyed) {
      return { bytes: Buffer.alloc(0), tooLarge: false, aborted: true };
    }
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      let settled = false;

      const cleanupRef: { fn: (() => void) | undefined } = { fn: undefined };

      const onData = (chunk: Buffer): void => {
        if (settled) {
          return;
        }
        total += chunk.length;
        if (total > maxBytes) {
          settled = true;
          cleanupRef.fn?.();
          req.pause();
          resolve({ bytes: Buffer.alloc(0), tooLarge: true, aborted: false });
          return;
        }
        chunks.push(chunk);
      };

      const onEnd = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanupRef.fn?.();
        resolve({ bytes: Buffer.concat(chunks), tooLarge: false, aborted: false });
      };

      const onAborted = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanupRef.fn?.();
        resolve({ bytes: Buffer.alloc(0), tooLarge: false, aborted: true });
      };

      const onClose = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanupRef.fn?.();
        resolve({ bytes: Buffer.alloc(0), tooLarge: false, aborted: !req.complete });
      };

      const onError = (error: Error): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanupRef.fn?.();
        reject(error);
      };

      cleanupRef.fn = (): void => {
        req.off("data", onData);
        req.off("end", onEnd);
        req.off("error", onError);
        req.off("aborted", onAborted);
        req.off("close", onClose);
      };

      req.on("data", onData);
      req.on("end", onEnd);
      req.on("aborted", onAborted);
      req.on("close", onClose);
      req.on("error", onError);
    });
  }

  static #createNullProtoRecord(): Record<string, string> {
    const record: Record<string, string> = {};
    Object.setPrototypeOf(record, null);
    return record;
  }

  static #mergeNullProto(
    base: Readonly<Record<string, string>>,
    overrides: Readonly<Record<string, string>>,
  ): Record<string, string> {
    const merged = HttpTransportAdapter.#createNullProtoRecord();
    for (const [key, value] of Object.entries(base)) {
      merged[key] = value;
    }
    for (const [key, value] of Object.entries(overrides)) {
      merged[key] = value;
    }
    return merged;
  }

  static #extractHeaders(req: IncomingMessage): Record<string, string> {
    const headers = HttpTransportAdapter.#createNullProtoRecord();
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === "string") {
        headers[key.toLowerCase()] = val;
      } else if (Array.isArray(val)) {
        headers[key.toLowerCase()] = val.join(", ");
      }
    }
    return headers;
  }

  static #extractQuery(parsedUrl: URL): Record<string, string> {
    const query = HttpTransportAdapter.#createNullProtoRecord();
    for (const [key, val] of parsedUrl.searchParams.entries()) {
      query[key] = val;
    }
    return query;
  }

  static #negotiateEncoding(acceptEncoding: string): "br" | "gzip" | null {
    if (acceptEncoding.trim().length === 0) {
      return null;
    }
    let brQ: number | undefined;
    let gzipQ: number | undefined;
    let starQ: number | undefined;

    for (const rawPart of acceptEncoding.split(",")) {
      const segments = rawPart
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const token = segments[0]?.toLowerCase();
      if (token === undefined) {
        continue;
      }
      let q = 1;
      for (const param of segments.slice(1)) {
        const lower = param.toLowerCase();
        if (lower.startsWith("q=")) {
          const parsed = Number(lower.slice(2).trim());
          q = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
        }
      }
      if (token === "br") {
        brQ = q;
      } else if (token === "gzip") {
        gzipQ = q;
      } else if (token === "*") {
        starQ = q;
      }
    }

    const effectiveBr = brQ ?? starQ ?? 0;
    const effectiveGzip = gzipQ ?? starQ ?? 0;
    if (effectiveBr <= 0 && effectiveGzip <= 0) {
      return null;
    }
    return effectiveBr >= effectiveGzip ? "br" : "gzip";
  }

  static #computeVaryHeader(
    headers: Readonly<Record<string, string>>,
    token: string,
  ): { readonly key: string; readonly value: string } {
    const existingKey = Object.keys(headers).find((key) => key.toLowerCase() === "vary");
    if (existingKey === undefined) {
      return { key: "vary", value: token };
    }
    const existingVal = headers[existingKey] ?? "";
    const parts = existingVal
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    if (!parts.some((part) => part.toLowerCase() === token.toLowerCase())) {
      parts.push(token);
    }
    return { key: existingKey, value: parts.join(", ") };
  }

  static #isResponseClosed(res: ServerResponse): boolean {
    return res.writableEnded || res.destroyed;
  }

  static #isSignalAborted(signal: AbortSignal): boolean {
    return signal.aborted;
  }

  static async #swallowPending(pending: Promise<unknown>): Promise<void> {
    try {
      await pending;
    } catch {
      // Ignore post-abort iterator rejection after disconnect.
    }
  }

  static #writeSanitizedProblem(
    res: ServerResponse,
    status: number,
    problemSlug: string,
    title: string,
    detail: string,
    code: string,
    faultClass: string,
    retryable: boolean,
    extraHeaders?: Readonly<Record<string, string>>,
    onFinish?: () => void,
  ): void {
    if (res.writableEnded || res.destroyed) {
      onFinish?.();
      return;
    }
    try {
      const payload = JSON.stringify({
        type: `https://voloux.dev/problems/${problemSlug}`,
        title,
        status,
        detail,
        code,
        faultClass,
        retryable,
      });
      if (!res.headersSent) {
        res.writeHead(status, {
          "content-type": "application/problem+json",
          "content-length": String(Buffer.byteLength(payload, "utf8")),
          ...extraHeaders,
        });
      }
      res.end(payload, () => {
        onFinish?.();
      });
    } catch {
      res.destroy();
      onFinish?.();
    }
  }

  static #rejectUpgrade(socket: Duplex, statusCode: number, reason: string): void {
    if (!socket.destroyed) {
      try {
        socket.write(
          `HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
        );
        socket.end();
      } catch {
        socket.destroy();
      }
    }
  }

  static #compareRouteSpecificity(left: readonly string[], right: readonly string[]): number {
    const leftStatic = left.filter((seg) => !seg.startsWith(":")).length;
    const rightStatic = right.filter((seg) => !seg.startsWith(":")).length;
    if (leftStatic !== rightStatic) {
      return rightStatic - leftStatic;
    }
    const minLen = Math.min(left.length, right.length);
    for (let i = 0; i < minLen; i += 1) {
      const lParam = left[i]?.startsWith(":") ?? false;
      const rParam = right[i]?.startsWith(":") ?? false;
      if (lParam !== rParam) {
        return lParam ? 1 : -1;
      }
    }
    return 0;
  }

  static #matchPath(
    patternSegments: readonly string[],
    actualSegments: readonly string[],
  ):
    | { readonly kind: "match"; readonly params: Record<string, string> }
    | { readonly kind: "no-match" }
    | { readonly kind: "bad-encoding" } {
    if (patternSegments.length !== actualSegments.length) {
      return { kind: "no-match" };
    }
    const params = HttpTransportAdapter.#createNullProtoRecord();
    for (const [index, patternSeg] of patternSegments.entries()) {
      const actualSeg = actualSegments[index];
      if (actualSeg === undefined) {
        return { kind: "no-match" };
      }
      if (patternSeg.startsWith(":")) {
        try {
          params[patternSeg.slice(1)] = decodeURIComponent(actualSeg);
        } catch {
          return { kind: "bad-encoding" };
        }
      } else if (patternSeg !== actualSeg) {
        return { kind: "no-match" };
      }
    }
    return { kind: "match", params };
  }
}
