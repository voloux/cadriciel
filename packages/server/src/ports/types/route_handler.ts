import type { TransportRequest } from "./transport_request.js";
import type { TransportResponse } from "./transport_response.js";

export type RouteHandler = (request: TransportRequest) => Promise<TransportResponse>;
