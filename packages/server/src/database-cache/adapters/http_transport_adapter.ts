import { createHash } from "node:crypto";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { URL } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";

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
  readonly #inFlightPromises = new Map<number, Promise<void>>();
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
  }

  registerStreamRoute(protocol: "ws" | "sse", path: string, handler: StreamRouteHandler): void {
    this.#streamRoutes.push({
      protocol,
      path,
      segments: path.split("/").filter((part) => part.length > 0),
      handler,
    });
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
    const maxHeaderSize = this.#config.limits?.maxHeaderBytes ?? 32_768;
    const onRequest = (req: IncomingMessage, res: ServerResponse): void => {
      this.#reqSeq += 1;
      const reqId = this.#reqSeq;
      const run = async (): Promise<void> => {
        try {
          await this.#handleHttpRequest(req, res);
        } finally {
          this.#inFlightPromises.delete(reqId);
        }
      };
      this.#inFlightPromises.set(reqId, run());
    };

    if (this.#config.tls?.certPem !== undefined && this.#config.tls.keyPem !== undefined) {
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

    this.#server.on("upgrade", (req: IncomingMessage, socket: Duplex) => {
      void this.#handleWebSocketUpgrade(req, socket);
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
      return err(internalFault(undefined, "Failed to bind HTTP transport listener."));
    }
  }

  async stop(graceMs = 25_000): Promise<void> {
    this.#ready = false;
    for (const wsSocket of this.#activeWebSockets) {
      const closeFrame = HttpTransportAdapter.#encodeWebSocketClose(1001);
      wsSocket.write(closeFrame);
      wsSocket.end();
    }
    this.#activeWebSockets.clear();

    const server = this.#server;
    if (server === null) {
      return;
    }
    this.#server = null;

    const closePromise = new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });

    const drainInFlight = async (): Promise<void> => {
      await Promise.all(this.#inFlightPromises.values());
    };
    const drainPromise = drainInFlight();
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<void>((resolve) => {
      graceTimer = setTimeout(resolve, graceMs);
      graceTimer.unref();
    });

    await Promise.race([Promise.all([closePromise, drainPromise]), timeoutPromise]);
    if (graceTimer !== undefined) {
      clearTimeout(graceTimer);
    }
    this.#boundAddress = null;
  }

  async dispatch(request: TransportRequest): Promise<TransportResponse> {
    if (request.path === "/livez") {
      return {
        statusCode: 200,
        headers: { "content-type": "application/json" },
        body: { status: "live" },
      };
    }
    if (request.path === "/readyz") {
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
      if (request.protocol === "http" && route.method !== request.method.toUpperCase()) {
        continue;
      }
      const params = HttpTransportAdapter.#matchPath(route.segments, reqSegments);
      if (params !== null) {
        return route.handler({ ...request, params: { ...params, ...request.params } });
      }
    }
    return {
      statusCode: 404,
      headers: { "content-type": "application/problem+json" },
      body: {
        type: "https://voloux.dev/problems/not_found",
        title: "Not Found",
        status: 404,
        detail: `No route matched ${request.method} ${request.path}.`,
        code: "NOT_FOUND",
        faultClass: "ValidationFault",
        retryable: false,
      },
    };
  }

  async #handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const parsedUrl = new URL(req.url ?? "/", "http://localhost");
    const pathname = parsedUrl.pathname;
    const method = (req.method ?? "GET").toUpperCase();
    const headers: Record<string, string> = {};
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === "string") {
        headers[key.toLowerCase()] = val;
      } else if (Array.isArray(val)) {
        headers[key.toLowerCase()] = val.join(", ");
      }
    }
    const query: Record<string, string> = {};
    for (const [key, val] of parsedUrl.searchParams.entries()) {
      query[key] = val;
    }

    const abortController = new AbortController();
    req.on("close", () => {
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
        const params = HttpTransportAdapter.#matchPath(streamRoute.segments, reqSegments);
        if (params !== null) {
          matchedSse = { handler: streamRoute.handler, params };
          break;
        }
      }
      if (matchedSse !== undefined) {
        res.writeHead(200, {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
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
            res.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
          },
          () => abortController.signal.aborted,
        );
        res.end();
        return;
      }
    }

    const maxBodyBytes = this.#config.limits?.maxBodyBytes ?? 1_048_576;
    const bodyRead = await HttpTransportAdapter.#readBody(req, maxBodyBytes);
    if (bodyRead.tooLarge) {
      res.writeHead(413, { "content-type": "application/problem+json" });
      res.end(
        JSON.stringify({
          type: "https://voloux.dev/problems/payload_too_large",
          title: "ValidationFault",
          status: 413,
          detail: "Payload exceeds configured byte ceiling.",
          code: "PAYLOAD_TOO_LARGE",
          faultClass: "ValidationFault",
          retryable: false,
        }),
      );
      return;
    }

    let parsedBody: unknown = undefined;
    if (bodyRead.bytes.byteLength > 0) {
      try {
        parsedBody = JSON.parse(bodyRead.bytes.toString("utf8"));
      } catch {
        res.writeHead(400, { "content-type": "application/problem+json" });
        res.end(
          JSON.stringify({
            type: "https://voloux.dev/problems/invalid_json",
            title: "ValidationFault",
            status: 400,
            detail: "Malformed JSON request body.",
            code: "INVALID_JSON",
            faultClass: "ValidationFault",
            retryable: false,
          }),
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
      params: {},
      body: parsedBody,
      rawBodyBytes: bodyRead.bytes.byteLength,
      remoteIp: req.socket.remoteAddress ?? "127.0.0.1",
      signal: abortController.signal,
    });

    const serialized = Buffer.from(JSON.stringify(response.body ?? null), "utf8");
    const outHeaders: Record<string, string> = { ...response.headers };
    let payloadBuf: Buffer = serialized;
    const acceptEnc = headers["accept-encoding"] ?? "";
    if (serialized.length >= 512 && headers["authorization"] === undefined) {
      if (acceptEnc.includes("br")) {
        payloadBuf = brotliCompressSync(serialized);
        outHeaders["content-encoding"] = "br";
      } else if (acceptEnc.includes("gzip")) {
        payloadBuf = gzipSync(serialized);
        outHeaders["content-encoding"] = "gzip";
      }
    }
    outHeaders["content-length"] = String(payloadBuf.length);
    res.writeHead(response.statusCode, outHeaders);
    res.end(payloadBuf);
  }

  async #handleWebSocketUpgrade(req: IncomingMessage, socket: Duplex): Promise<void> {
    const wsKey = req.headers["sec-websocket-key"];
    if (typeof wsKey !== "string" || wsKey.length === 0) {
      socket.destroy();
      return;
    }
    const acceptKey = createHash("sha1")
      .update(`${wsKey}${HttpTransportAdapter.#WS_MAGIC_GUID}`)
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

    this.#activeWebSockets.add(socket);
    const abortController = new AbortController();
    socket.on("close", () => {
      this.#activeWebSockets.delete(socket);
      abortController.abort();
    });

    const parsedUrl = new URL(req.url ?? "/", "http://localhost");
    const reqSegments = parsedUrl.pathname.split("/").filter((part) => part.length > 0);
    let matchedWs:
      | { readonly handler: StreamRouteHandler; readonly params: Record<string, string> }
      | undefined;
    for (const streamRoute of this.#streamRoutes) {
      if (streamRoute.protocol !== "ws") {
        continue;
      }
      const params = HttpTransportAdapter.#matchPath(streamRoute.segments, reqSegments);
      if (params !== null) {
        matchedWs = { handler: streamRoute.handler, params };
        break;
      }
    }
    if (matchedWs !== undefined) {
      const stream = matchedWs.handler({
        protocol: "ws",
        method: "WS",
        path: parsedUrl.pathname,
        headers: {},
        query: {},
        params: matchedWs.params,
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: req.socket.remoteAddress ?? "127.0.0.1",
        signal: abortController.signal,
      });
      await HttpTransportAdapter.#pumpAsyncIterable(
        stream,
        (framePayload) => {
          socket.write(HttpTransportAdapter.#encodeWebSocketText(JSON.stringify(framePayload)));
        },
        () => abortController.signal.aborted,
      );
      socket.write(HttpTransportAdapter.#encodeWebSocketClose(1000));
      socket.end();
      return;
    }
    socket.write(HttpTransportAdapter.#encodeWebSocketClose(1008));
    socket.end();
  }

  static async #pumpAsyncIterable(
    iterable: AsyncIterable<unknown>,
    onChunk: (chunk: unknown) => void,
    isAborted: () => boolean,
  ): Promise<void> {
    const iterator = iterable[Symbol.asyncIterator]();
    const step = async (): Promise<void> => {
      if (isAborted()) {
        await iterator.return?.();
        return;
      }
      const next = await iterator.next();
      if (next.done === true) {
        return;
      }
      onChunk(next.value);
      return step();
    };
    await step();
  }

  static #encodeWebSocketText(text: string): Buffer {
    const payload = Buffer.from(text, "utf8");
    if (payload.length < 126) {
      const header = Buffer.from([129, payload.length]);
      return Buffer.concat([header, payload]);
    }
    const header = Buffer.alloc(4);
    header.writeUInt8(129, 0);
    header.writeUInt8(126, 1);
    header.writeUInt16BE(payload.length, 2);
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
  ): Promise<{ readonly bytes: Buffer; readonly tooLarge: boolean }> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      let tooLarge = false;
      req.on("data", (chunk: Buffer) => {
        total += chunk.length;
        if (total > maxBytes) {
          tooLarge = true;
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        resolve({ bytes: tooLarge ? Buffer.alloc(0) : Buffer.concat(chunks), tooLarge });
      });
      req.on("error", reject);
    });
  }

  static #matchPath(
    patternSegments: readonly string[],
    actualSegments: readonly string[],
  ): Record<string, string> | null {
    if (patternSegments.length !== actualSegments.length) {
      return null;
    }
    const params: Record<string, string> = {};
    for (const [index, patternSeg] of patternSegments.entries()) {
      const actualSeg = actualSegments[index];
      if (actualSeg === undefined) {
        return null;
      }
      if (patternSeg.startsWith(":")) {
        params[patternSeg.slice(1)] = decodeURIComponent(actualSeg);
      } else if (patternSeg !== actualSeg) {
        return null;
      }
    }
    return params;
  }
}
