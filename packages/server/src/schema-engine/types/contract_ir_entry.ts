import type { SchemaIrNode } from "./schema_ir_node.js";

export interface ContractIrEntry {
  readonly name: string;
  readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
  readonly version: string;
  readonly description?: string;
  readonly deprecatedSunsetDate?: string;
  readonly input: SchemaIrNode;
  readonly output: SchemaIrNode;
  readonly errors: readonly string[];
}
