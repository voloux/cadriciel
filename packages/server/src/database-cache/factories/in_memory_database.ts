import { InMemoryDatabaseAdapter } from "../adapters/in_memory_database_adapter.js";

export function inMemoryDatabase(): InMemoryDatabaseAdapter {
  return new InMemoryDatabaseAdapter();
}
