import { HttpTransportAdapter } from "../adapters/http_transport_adapter.js";

import type { HttpTransportConfig } from "../types/http_transport_config.js";

export function httpTransport(config: HttpTransportConfig): HttpTransportAdapter {
  return new HttpTransportAdapter(config);
}
