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

      const escapedName = AsyncApiGenerator.#escapeJsonPointerToken(contract.name);
      const channelRef = `#/channels/${escapedName}`;
      const inboundMessageRef = `${channelRef}/messages/inbound`;
      const outboundMessageRef = `${channelRef}/messages/outbound`;

      const channelDef: Record<string, unknown> = {
        address: contract.path,
        ...(contract.description === undefined ? {} : { description: contract.description }),
        ...(contract.deprecatedSunsetDate === undefined
          ? {}
          : { deprecated: true, "x-sunset": contract.deprecatedSunsetDate }),
        messages: {
          inbound: { payload: JsonSchemaGenerator.fromIr(contract.input) },
          outbound: { payload: JsonSchemaGenerator.fromIr(contract.output) },
        },
      };

      const operationDef: Record<string, unknown> = {
        action: "receive",
        channel: { $ref: channelRef },
        messages: [{ $ref: inboundMessageRef }],
        ...(contract.description === undefined ? {} : { description: contract.description }),
        ...(contract.deprecatedSunsetDate === undefined
          ? {}
          : { deprecated: true, "x-sunset": contract.deprecatedSunsetDate }),
        ...(contract.protocol === "ws"
          ? { reply: { channel: { $ref: channelRef }, messages: [{ $ref: outboundMessageRef }] } }
          : {}),
      };

      AsyncApiGenerator.#setSafeProperty(channels, contract.name, channelDef);
      AsyncApiGenerator.#setSafeProperty(operations, `handle_${contract.name}`, operationDef);
    }

    return {
      asyncapi: "3.0.0",
      info: { title: input.title, version: input.version },
      channels,
      operations,
    };
  }

  static #escapeJsonPointerToken(token: string): string {
    return token.replaceAll("~", "~0").replaceAll("/", "~1");
  }

  static #setSafeProperty(target: Record<string, unknown>, key: string, value: unknown): void {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
}
