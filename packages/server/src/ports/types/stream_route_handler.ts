import type { TransportRequest } from "./transport_request.js";

export type StreamRouteHandler = (request: TransportRequest) => AsyncIterable<unknown>;
