import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";
import type { RouteHandler } from "../types/route_handler.js";
import type { StreamRouteHandler } from "../types/stream_route_handler.js";
import type { TransportRequest } from "../types/transport_request.js";
import type { TransportResponse } from "../types/transport_response.js";

export interface TransportPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly registerRoute: (
    protocol: "http" | "ws" | "sse" | "grpc" | "event",
    method: string,
    path: string,
    handler: RouteHandler,
  ) => void;
  readonly registerStreamRoute: (
    protocol: "ws" | "sse",
    path: string,
    handler: StreamRouteHandler,
  ) => void;
  readonly setReadiness: (ready: boolean) => void;
  readonly start: () => Promise<Result<void, PlatformFault>>;
  readonly stop: (graceMs?: number) => Promise<void>;
  readonly getAddress: () => { readonly host: string; readonly port: number } | null;
  readonly dispatch?: (request: TransportRequest) => Promise<TransportResponse>;
  readonly dispatchStream?: (request: TransportRequest) => AsyncIterable<unknown>;
}
