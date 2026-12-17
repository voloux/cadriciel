import type { ContractIrEntry } from "../types/contract_ir_entry.js";
import type { SchemaIrNode } from "../types/schema_ir_node.js";

export class ProtobufGenerator {
  static readonly #RESERVED_TAG_START = 19_000;
  static readonly #RESERVED_TAG_END = 19_999;
  static readonly #PROTO_KEYWORDS = new Set([
    "bool",
    "bytes",
    "double",
    "edition",
    "enum",
    "extend",
    "extensions",
    "false",
    "fixed32",
    "fixed64",
    "float",
    "group",
    "import",
    "inf",
    "int32",
    "int64",
    "map",
    "max",
    "message",
    "nan",
    "oneof",
    "option",
    "optional",
    "package",
    "public",
    "repeated",
    "required",
    "reserved",
    "returns",
    "rpc",
    "service",
    "sfixed32",
    "sfixed64",
    "sint32",
    "sint64",
    "stream",
    "string",
    "syntax",
    "to",
    "true",
    "uint32",
    "uint64",
    "weak",
  ]);

  static generate(input: {
    readonly packageName: string;
    readonly serviceName: string;
    readonly contracts: readonly ContractIrEntry[];
  }): string {
    const safePackage = ProtobufGenerator.#sanitizePackageName(input.packageName);
    const safeService = ProtobufGenerator.#sanitizeTypeName(input.serviceName, "Service");
    const lines: string[] = [
      'syntax = "proto3";',
      `package ${safePackage};`,
      "",
      `service ${safeService} {`,
    ];
    const messageBlocks: string[] = [];
    const usedRpcNames = new Set<string>();
    const usedTopLevelMessages = new Set<string>();

    for (const contract of input.contracts) {
      const basePascal = ProtobufGenerator.#toPascalCase(contract.name, "Operation");
      const rpcName = ProtobufGenerator.#disambiguate(basePascal, usedRpcNames);
      const reqName = ProtobufGenerator.#disambiguate(`${rpcName}Request`, usedTopLevelMessages);
      const resName = ProtobufGenerator.#disambiguate(`${rpcName}Response`, usedTopLevelMessages);
      const reqStreamPrefix = contract.protocol === "ws" ? "stream " : "";
      const resStreamPrefix =
        contract.protocol === "ws" || contract.protocol === "sse" ? "stream " : "";
      lines.push(
        `  rpc ${rpcName} (${reqStreamPrefix}${reqName}) returns (${resStreamPrefix}${resName});`,
      );
      messageBlocks.push(ProtobufGenerator.#emitMessage(reqName, contract.input, ""));
      messageBlocks.push(ProtobufGenerator.#emitMessage(resName, contract.output, ""));
    }

    lines.push("}", "", ...messageBlocks);
    return lines.join("\n");
  }

  static #sanitizePackageName(value: string): string {
    const segments = value
      .split(".")
      .map((segment) => ProtobufGenerator.#sanitizeFieldIdentifier(segment, "pkg"))
      .filter((segment) => segment.length > 0);
    return segments.length > 0 ? segments.join(".") : "pkg";
  }

  static #sanitizeTypeName(value: string, fallback: string): string {
    const cleaned = value.replaceAll(/[^a-zA-Z0-9_]/g, "");
    if (cleaned.length === 0) {
      return fallback;
    }
    const prefixed = /^[0-9]/.test(cleaned) ? `${fallback}${cleaned}` : cleaned;
    return ProtobufGenerator.#PROTO_KEYWORDS.has(prefixed.toLowerCase())
      ? `${prefixed}Type`
      : prefixed;
  }

  static #toPascalCase(value: string, fallback: string): string {
    const joined = value
      .split(/[^a-zA-Z0-9]+/)
      .filter((part) => part.length > 0)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join("");
    return ProtobufGenerator.#sanitizeTypeName(joined, fallback);
  }

  static #toScreamingSnake(value: string, fallback: string): string {
    const normalized = value
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replaceAll(/[^a-zA-Z0-9]+/g, "_")
      .replaceAll(/^_+|_+$/g, "")
      .toUpperCase();
    if (normalized.length === 0) {
      return fallback;
    }
    return /^[0-9]/.test(normalized) ? `${fallback}_${normalized}` : normalized;
  }

  static #sanitizeFieldIdentifier(value: string, fallback = "field"): string {
    const replaced = value.replaceAll(/[^a-zA-Z0-9_]/g, "_");
    let candidate = replaced.length === 0 ? fallback : replaced;
    if (/^[0-9]/.test(candidate)) {
      candidate = `${fallback}_${candidate}`;
    }
    if (ProtobufGenerator.#PROTO_KEYWORDS.has(candidate)) {
      candidate = `${candidate}_field`;
    }
    return candidate;
  }

  static #disambiguate(base: string, used: Set<string>, separator = ""): string {
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    let suffix = 2;
    while (used.has(`${base}${separator}${suffix}`)) {
      suffix += 1;
    }
    const unique = `${base}${separator}${suffix}`;
    used.add(unique);
    return unique;
  }

  static #nextWireTag(current: number): number {
    if (
      current >= ProtobufGenerator.#RESERVED_TAG_START &&
      current <= ProtobufGenerator.#RESERVED_TAG_END
    ) {
      return ProtobufGenerator.#RESERVED_TAG_END + 1;
    }
    return current;
  }

  static #emitEnum(name: string, values: readonly string[], indent: string): string {
    const prefix = ProtobufGenerator.#toScreamingSnake(name, "ENUM");
    const usedValues = new Set<string>([`${prefix}_UNSPECIFIED`]);
    const lines: string[] = [`${indent}enum ${name} {`, `${indent}  ${prefix}_UNSPECIFIED = 0;`];
    let tag = 1;
    for (const rawValue of values) {
      const valueSuffix = ProtobufGenerator.#toScreamingSnake(rawValue, "VALUE");
      const enumValueName = ProtobufGenerator.#disambiguate(
        `${prefix}_${valueSuffix}`,
        usedValues,
        "_",
      );
      lines.push(`${indent}  ${enumValueName} = ${tag};`);
      tag += 1;
    }
    lines.push(`${indent}}`);
    return lines.join("\n");
  }

  static #emitMessage(name: string, ir: SchemaIrNode, indent: string): string {
    const childIndent = `${indent}  `;
    const nestedDefs: string[] = [];
    const fieldLines: string[] = [];
    const usedNestedTypes = new Set<string>([name]);
    const usedFieldNames = new Set<string>();
    let tag = 1;

    const entries =
      ir.kind === "object" ? Object.entries(ir.properties ?? {}) : [["value", ir] as const];

    for (const [rawKey, prop] of entries) {
      const baseField = ProtobufGenerator.#sanitizeFieldIdentifier(rawKey);
      const fieldName = ProtobufGenerator.#disambiguate(baseField, usedFieldNames, "_");
      const assignedTag = ProtobufGenerator.#nextWireTag(tag);
      tag = assignedTag + 1;

      const fieldDecl = ProtobufGenerator.#emitField(
        rawKey,
        fieldName,
        prop,
        assignedTag,
        childIndent,
        usedNestedTypes,
        nestedDefs,
      );
      fieldLines.push(`${childIndent}${fieldDecl}`);
    }

    const lines: string[] = [
      `${indent}message ${name} {`,
      ...nestedDefs,
      ...fieldLines,
      `${indent}}`,
    ];
    if (indent === "") {
      lines.push("");
    }
    return lines.join("\n");
  }

  static #emitField(
    rawKey: string,
    fieldName: string,
    prop: SchemaIrNode,
    tag: number,
    indent: string,
    usedNestedTypes: Set<string>,
    nestedDefs: string[],
  ): string {
    const optionalPrefix = prop.optional ? "optional " : "";

    switch (prop.kind) {
      case "string":
      case "literal":
      case "union": {
        return `${optionalPrefix}string ${fieldName} = ${tag};`;
      }
      case "integer": {
        return `${optionalPrefix}int64 ${fieldName} = ${tag};`;
      }
      case "number": {
        return `${optionalPrefix}double ${fieldName} = ${tag};`;
      }
      case "boolean": {
        return `${optionalPrefix}bool ${fieldName} = ${tag};`;
      }
      case "enum": {
        const enumName = ProtobufGenerator.#disambiguate(
          ProtobufGenerator.#toPascalCase(rawKey, "Enum"),
          usedNestedTypes,
        );
        nestedDefs.push(ProtobufGenerator.#emitEnum(enumName, prop.enumValues ?? [], indent));
        return `${optionalPrefix}${enumName} ${fieldName} = ${tag};`;
      }
      case "object": {
        const nestedName = ProtobufGenerator.#disambiguate(
          ProtobufGenerator.#toPascalCase(prop.name ?? rawKey, "Message"),
          usedNestedTypes,
        );
        nestedDefs.push(ProtobufGenerator.#emitMessage(nestedName, prop, indent));
        return `${optionalPrefix}${nestedName} ${fieldName} = ${tag};`;
      }
      case "record": {
        const valueType = ProtobufGenerator.#resolveMapValueType(
          rawKey,
          prop.valueSchema,
          indent,
          usedNestedTypes,
          nestedDefs,
        );
        return `map<string, ${valueType}> ${fieldName} = ${tag};`;
      }
      case "array": {
        const elemType = ProtobufGenerator.#resolveArrayElementType(
          rawKey,
          prop.element,
          indent,
          usedNestedTypes,
          nestedDefs,
        );
        return `repeated ${elemType} ${fieldName} = ${tag};`;
      }
    }
  }

  static #resolveMapValueType(
    rawKey: string,
    valueSchema: SchemaIrNode | undefined,
    indent: string,
    usedNestedTypes: Set<string>,
    nestedDefs: string[],
  ): string {
    if (valueSchema === undefined) {
      return "string";
    }
    switch (valueSchema.kind) {
      case "string":
      case "literal":
      case "union": {
        return "string";
      }
      case "integer": {
        return "int64";
      }
      case "number": {
        return "double";
      }
      case "boolean": {
        return "bool";
      }
      case "enum": {
        const enumName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Map")}Value`,
          usedNestedTypes,
        );
        nestedDefs.push(
          ProtobufGenerator.#emitEnum(enumName, valueSchema.enumValues ?? [], indent),
        );
        return enumName;
      }
      case "object": {
        const msgName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(valueSchema.name ?? rawKey, "Map")}Value`,
          usedNestedTypes,
        );
        nestedDefs.push(ProtobufGenerator.#emitMessage(msgName, valueSchema, indent));
        return msgName;
      }
      case "array": {
        const wrapperName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Map")}List`,
          usedNestedTypes,
        );
        const wrapperIr: SchemaIrNode = {
          kind: "object",
          optional: false,
          nullable: false,
          properties: { items: valueSchema },
        };
        nestedDefs.push(ProtobufGenerator.#emitMessage(wrapperName, wrapperIr, indent));
        return wrapperName;
      }
      case "record": {
        const wrapperName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Map")}Entry`,
          usedNestedTypes,
        );
        const wrapperIr: SchemaIrNode = {
          kind: "object",
          optional: false,
          nullable: false,
          properties: { entries: valueSchema },
        };
        nestedDefs.push(ProtobufGenerator.#emitMessage(wrapperName, wrapperIr, indent));
        return wrapperName;
      }
    }
  }

  static #resolveArrayElementType(
    rawKey: string,
    element: SchemaIrNode | undefined,
    indent: string,
    usedNestedTypes: Set<string>,
    nestedDefs: string[],
  ): string {
    if (element === undefined) {
      return "string";
    }
    switch (element.kind) {
      case "string":
      case "literal":
      case "union": {
        return "string";
      }
      case "integer": {
        return "int64";
      }
      case "number": {
        return "double";
      }
      case "boolean": {
        return "bool";
      }
      case "enum": {
        const enumName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Item")}Item`,
          usedNestedTypes,
        );
        nestedDefs.push(ProtobufGenerator.#emitEnum(enumName, element.enumValues ?? [], indent));
        return enumName;
      }
      case "object": {
        const msgName = ProtobufGenerator.#disambiguate(
          ProtobufGenerator.#toPascalCase(element.name ?? `${rawKey}Item`, "Item"),
          usedNestedTypes,
        );
        nestedDefs.push(ProtobufGenerator.#emitMessage(msgName, element, indent));
        return msgName;
      }
      case "array": {
        const wrapperName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Array")}List`,
          usedNestedTypes,
        );
        const wrapperIr: SchemaIrNode = {
          kind: "object",
          optional: false,
          nullable: false,
          properties: { items: element },
        };
        nestedDefs.push(ProtobufGenerator.#emitMessage(wrapperName, wrapperIr, indent));
        return wrapperName;
      }
      case "record": {
        const wrapperName = ProtobufGenerator.#disambiguate(
          `${ProtobufGenerator.#toPascalCase(rawKey, "Array")}Entry`,
          usedNestedTypes,
        );
        const wrapperIr: SchemaIrNode = {
          kind: "object",
          optional: false,
          nullable: false,
          properties: { entries: element },
        };
        nestedDefs.push(ProtobufGenerator.#emitMessage(wrapperName, wrapperIr, indent));
        return wrapperName;
      }
    }
  }
}
