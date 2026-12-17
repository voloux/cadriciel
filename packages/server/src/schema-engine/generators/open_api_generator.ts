import { JsonSchemaGenerator } from "./json_schema_generator.js";

import type { ContractIrEntry } from "../types/contract_ir_entry.js";

export class OpenApiGenerator {
  static generate(input: {
    readonly title: string;
    readonly version: string;
    readonly contracts: readonly ContractIrEntry[];
  }): Readonly<Record<string, unknown>> {
    const paths: Record<string, Record<string, unknown>> = {};
    for (const contract of input.contracts) {
      if (contract.protocol !== "http" && contract.protocol !== "sse") {
        continue;
      }
      const openApiPath = contract.path.replaceAll(/:([a-zA-Z0-9_]+)/g, "{$1}");
      const methodKey = (contract.method ?? "POST").toLowerCase();
      paths[openApiPath] ??= {};
      const pathEntry = paths[openApiPath];
      const isBodyMethod = methodKey === "post" || methodKey === "put" || methodKey === "patch";
      const responses: Record<string, unknown> = {
        "200": {
          description: "Success",
          content: { "application/json": { schema: JsonSchemaGenerator.fromIr(contract.output) } },
        },
        "400": { description: "ValidationFault (RFC 9457 Problem Details)" },
        "401": { description: "AuthorizationFault (RFC 9457 Problem Details)" },
      };
      if (contract.errors.length > 0) {
        responses["422"] = { description: `DomainConflict: ${contract.errors.join(", ")}` };
      }
      pathEntry[methodKey] = {
        operationId: contract.name,
        ...(contract.description === undefined ? {} : { description: contract.description }),
        ...(contract.deprecatedSunsetDate === undefined ? {} : { deprecated: true }),
        ...(isBodyMethod
          ? {
              requestBody: {
                required: true,
                content: {
                  "application/json": { schema: JsonSchemaGenerator.fromIr(contract.input) },
                },
              },
            }
          : {}),
        responses,
      };
    }

    return { openapi: "3.1.0", info: { title: input.title, version: input.version }, paths };
  }
}
