import { JsonSchemaGenerator } from "./json_schema_generator.js";

import type { ContractIrEntry } from "../types/contract_ir_entry.js";

export class AsyncApiGenerator {
  static generate(input: {
    readonly title: string;
    readonly version: string;
    readonly contracts: readonly ContractIrEntry[];
  }): Readonly<Record<string, unknown>> {
    const channels: Record<string, unknown> = {};
    const operations: Record<string, unknown> = {};
    for (const contract of input.contracts) {
      if (contract.protocol !== "ws" && contract.protocol !== "event") {
        continue;
      }
      channels[contract.name] = {
        address: contract.path,
        messages: {
          inbound: { payload: JsonSchemaGenerator.fromIr(contract.input) },
          outbound: { payload: JsonSchemaGenerator.fromIr(contract.output) },
        },
      };
      operations[`handle_${contract.name}`] = {
        action: "receive",
        channel: { $ref: `#/channels/${contract.name}` },
      };
    }

    return {
      asyncapi: "3.0.0",
      info: { title: input.title, version: input.version },
      channels,
      operations,
    };
  }
}
