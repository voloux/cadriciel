import type { ContractIrEntry } from "../types/contract_ir_entry.js";
import type { SchemaIrNode } from "../types/schema_ir_node.js";

export class ProtobufGenerator {
  static generate(input: {
    readonly packageName: string;
    readonly serviceName: string;
    readonly contracts: readonly ContractIrEntry[];
  }): string {
    const lines: string[] = [
      'syntax = "proto3";',
      `package ${input.packageName};`,
      "",
      `service ${input.serviceName} {`,
    ];
    const messageBlocks: string[] = [];

    for (const contract of input.contracts) {
      const pascal = ProtobufGenerator.#toPascalCase(contract.name);
      const reqName = `${pascal}Request`;
      const resName = `${pascal}Response`;
      const streamPrefix =
        contract.protocol === "ws" || contract.protocol === "sse" ? "stream " : "";
      lines.push(`  rpc ${pascal} (${reqName}) returns (${streamPrefix}${resName});`);
      messageBlocks.push(ProtobufGenerator.#emitMessage(reqName, contract.input));
      messageBlocks.push(ProtobufGenerator.#emitMessage(resName, contract.output));
    }

    lines.push("}", "", ...messageBlocks);
    return lines.join("\n");
  }

  static #toPascalCase(value: string): string {
    return value
      .split(/[^a-zA-Z0-9]+/)
      .filter((part) => part.length > 0)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join("");
  }

  static #emitMessage(name: string, ir: SchemaIrNode): string {
    const lines: string[] = [`message ${name} {`];
    let index = 1;
    for (const [key, prop] of Object.entries(ir.properties ?? {})) {
      const protoType = ProtobufGenerator.#mapProtoType(prop);
      let modifier = "";
      if (prop.kind === "array") {
        modifier = "repeated ";
      } else if (prop.optional) {
        modifier = "optional ";
      }
      lines.push(`  ${modifier}${protoType} ${key} = ${index};`);
      index += 1;
    }
    lines.push("}", "");
    return lines.join("\n");
  }

  static #mapProtoType(ir: SchemaIrNode): string {
    switch (ir.kind) {
      case "string":
      case "enum":
      case "literal": {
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
      case "array": {
        return ir.element === undefined ? "string" : ProtobufGenerator.#mapProtoType(ir.element);
      }
      case "object":
      case "record":
      case "union": {
        return "string";
      }
    }
  }
}
