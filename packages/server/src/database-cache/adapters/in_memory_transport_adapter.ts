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
  #ready = false;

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

  async start(): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    this.#ready = true;
    return ok(undefined);
  }

  async stop(): Promise<void> {
    await Promise.resolve();
    this.#ready = false;
  }

  getAddress(): { readonly host: string; readonly port: number } | null {
    return { host: "in-memory", port: 0 };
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
      const matchedParams = InMemoryTransportAdapter.#matchPath(route.segments, reqSegments);
      if (matchedParams !== null) {
        return route.handler({ ...request, params: { ...matchedParams, ...request.params } });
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

  async *dispatchStream(request: TransportRequest): AsyncIterable<unknown> {
    const reqSegments = request.path.split("/").filter((part) => part.length > 0);
    for (const route of this.#streamRoutes) {
      if (route.protocol !== request.protocol) {
        continue;
      }
      const matchedParams = InMemoryTransportAdapter.#matchPath(route.segments, reqSegments);
      if (matchedParams !== null) {
        const iterable = route.handler({
          ...request,
          params: { ...matchedParams, ...request.params },
        });
        yield* iterable;
        return;
      }
    }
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
