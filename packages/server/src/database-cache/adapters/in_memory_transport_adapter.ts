import { URLSearchParams } from "node:url";

import { ok } from "../../result-pipeline/index.js";

import type {
  AdapterCapabilities,
  RouteHandler,
  StreamRouteHandler,
  TransportPort,
  TransportRequest,
  TransportResponse,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryTransportAdapter implements TransportPort {
  readonly name = "in-memory-transport";
  readonly capabilities: AdapterCapabilities = Object.freeze({ tls13HybridPqc: true });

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
  #started = false;
  #ready = false;

  registerRoute(
    protocol: "http" | "ws" | "sse" | "grpc" | "event",
    method: string,
    path: string,
    handler: RouteHandler,
  ): void {
    const cleanPath = InMemoryTransportAdapter.#stripQuery(path).pathname;
    this.#routes.push({
      protocol,
      method: method.toUpperCase(),
      path: cleanPath,
      segments: cleanPath.split("/").filter((part) => part.length > 0),
      handler,
    });
    this.#routes.sort((left, right) =>
      InMemoryTransportAdapter.#compareRouteSpecificity(left.segments, right.segments),
    );
  }

  registerStreamRoute(protocol: "ws" | "sse", path: string, handler: StreamRouteHandler): void {
    const cleanPath = InMemoryTransportAdapter.#stripQuery(path).pathname;
    this.#streamRoutes.push({
      protocol,
      path: cleanPath,
      segments: cleanPath.split("/").filter((part) => part.length > 0),
      handler,
    });
    this.#streamRoutes.sort((left, right) =>
      InMemoryTransportAdapter.#compareRouteSpecificity(left.segments, right.segments),
    );
  }

  setReadiness(ready: boolean): void {
    this.#ready = ready;
  }

  async start(): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    this.#started = true;
    this.#ready = true;
    return ok(undefined);
  }

  async stop(): Promise<void> {
    await Promise.resolve();
    this.#started = false;
    this.#ready = false;
  }

  getAddress(): { readonly host: string; readonly port: number } | null {
    return this.#started ? { host: "in-memory", port: 0 } : null;
  }

  async dispatch(request: TransportRequest): Promise<TransportResponse> {
    const { pathname, query: pathQuery } = InMemoryTransportAdapter.#stripQuery(request.path);
    const upperMethod = request.method.toUpperCase();

    if (pathname === "/livez") {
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
    if (pathname === "/readyz") {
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

    const normalizedHeaders = InMemoryTransportAdapter.#normalizeHeaders(request.headers);
    const mergedQuery = InMemoryTransportAdapter.#mergeNullProto(pathQuery, request.query);
    const reqSegments = pathname.split("/").filter((part) => part.length > 0);
    for (const route of this.#routes) {
      if (route.protocol !== request.protocol) {
        continue;
      }
      if (request.protocol === "http" && route.method !== upperMethod) {
        continue;
      }
      const match = InMemoryTransportAdapter.#matchPath(route.segments, reqSegments);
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
        const mergedParams = InMemoryTransportAdapter.#mergeNullProto(match.params, request.params);
        return route.handler({
          ...request,
          path: pathname,
          headers: normalizedHeaders,
          query: mergedQuery,
          params: mergedParams,
        });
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

  async *dispatchStream(request: TransportRequest): AsyncIterable<unknown> {
    const { pathname, query: pathQuery } = InMemoryTransportAdapter.#stripQuery(request.path);
    const normalizedHeaders = InMemoryTransportAdapter.#normalizeHeaders(request.headers);
    const mergedQuery = InMemoryTransportAdapter.#mergeNullProto(pathQuery, request.query);
    const reqSegments = pathname.split("/").filter((part) => part.length > 0);
    for (const route of this.#streamRoutes) {
      if (route.protocol !== request.protocol) {
        continue;
      }
      const match = InMemoryTransportAdapter.#matchPath(route.segments, reqSegments);
      if (match.kind === "bad-encoding") {
        return;
      }
      if (match.kind === "match") {
        const mergedParams = InMemoryTransportAdapter.#mergeNullProto(match.params, request.params);
        const iterable = route.handler({
          ...request,
          path: pathname,
          headers: normalizedHeaders,
          query: mergedQuery,
          params: mergedParams,
        });
        yield* iterable;
        return;
      }
    }
  }

  static #createNullProtoRecord(): Record<string, string> {
    const record: Record<string, string> = {};
    Object.setPrototypeOf(record, null);
    return record;
  }

  static #normalizeHeaders(headers: Readonly<Record<string, string>>): Record<string, string> {
    const normalized = InMemoryTransportAdapter.#createNullProtoRecord();
    for (const [key, value] of Object.entries(headers)) {
      normalized[key.toLowerCase()] = value;
    }
    return normalized;
  }

  static #mergeNullProto(
    base: Readonly<Record<string, string>>,
    overrides: Readonly<Record<string, string>>,
  ): Record<string, string> {
    const merged = InMemoryTransportAdapter.#createNullProtoRecord();
    for (const [key, value] of Object.entries(base)) {
      merged[key] = value;
    }
    for (const [key, value] of Object.entries(overrides)) {
      merged[key] = value;
    }
    return merged;
  }

  static #stripQuery(rawPath: string): {
    readonly pathname: string;
    readonly query: Record<string, string>;
  } {
    const queryIdx = rawPath.indexOf("?");
    if (queryIdx === -1) {
      return { pathname: rawPath, query: InMemoryTransportAdapter.#createNullProtoRecord() };
    }
    const pathname = rawPath.slice(0, queryIdx);
    const query = InMemoryTransportAdapter.#createNullProtoRecord();
    const searchParams = new URLSearchParams(rawPath.slice(queryIdx + 1));
    for (const [key, value] of searchParams.entries()) {
      query[key] = value;
    }
    return { pathname, query };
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
    const params = InMemoryTransportAdapter.#createNullProtoRecord();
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
