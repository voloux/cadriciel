import type { SchemaKind } from "./schema_kind.js";

export interface SchemaIrNode {
  readonly kind: SchemaKind;
  readonly name?: string;
  readonly description?: string;
  readonly optional: boolean;
  readonly nullable: boolean;
  readonly hasDefault?: boolean;
  readonly defaultValue?: unknown;
  readonly passthrough?: boolean;
  readonly passthroughAuditReason?: string;
  readonly pii?: boolean;
  readonly secret?: boolean;
  readonly encrypted?: boolean;
  readonly blindIndexed?: boolean;
  readonly immutable?: boolean;
  readonly deprecatedSunsetDate?: string;
  readonly format?: "email" | "uuid" | "iso-date-time";
  readonly min?: number;
  readonly max?: number;
  readonly pattern?: string;
  readonly patternFlags?: string;
  readonly literalValue?: string | number | boolean;
  readonly enumValues?: readonly string[];
  readonly properties?: Readonly<Record<string, SchemaIrNode>>;
  readonly element?: SchemaIrNode;
  readonly valueSchema?: SchemaIrNode;
  readonly variants?: readonly SchemaIrNode[];
}
