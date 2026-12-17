import { PostgresAdapter } from "../adapters/postgres_adapter.js";

import type { PostgresAdapterConfig } from "../types/postgres_adapter_config.js";

export function postgresAdapter(config: PostgresAdapterConfig): PostgresAdapter {
  return new PostgresAdapter(config);
}
