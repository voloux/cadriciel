import type { AnySchemaNode } from "./any_schema_node.js";
import type { SchemaRefinement } from "./schema_refinement.js";
import type { SchemaShape } from "./schema_shape.js";

export interface SchemaMetadata {
  readonly name?: string;
  readonly description?: string;
  readonly pii: boolean;
  readonly secret: boolean;
  readonly encrypted: boolean;
  readonly blindIndexed: boolean;
  readonly immutable: boolean;
  readonly deprecatedSunsetDate?: string;
  readonly passthrough: boolean;
  readonly passthroughAuditReason?: string;
  readonly optional: boolean;
  readonly nullable: boolean;
  readonly hasDefault: boolean;
  readonly defaultValue?: unknown;
  readonly format?: "email" | "uuid" | "iso-date-time";
  readonly min?: number;
  readonly max?: number;
  readonly pattern?: string;
  readonly patternFlags?: string;
  readonly trim?: boolean;
  readonly literalValue?: string | number | boolean;
  readonly enumValues?: readonly string[];
  readonly shape?: SchemaShape;
  readonly element?: AnySchemaNode;
  readonly valueSchema?: AnySchemaNode;
  readonly variants?: readonly AnySchemaNode[];
  readonly refinements?: readonly SchemaRefinement[];
}
