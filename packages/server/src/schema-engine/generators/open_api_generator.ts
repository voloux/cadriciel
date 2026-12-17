import { JsonSchemaGenerator } from "./json_schema_generator.js";

import type { ContractIrEntry } from "../types/contract_ir_entry.js";

export class OpenApiGenerator {
  static readonly #DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  static readonly #PATH_PARAM_REGEX = /:([a-zA-Z0-9_]+)/g;
  static readonly #PROBLEM_DETAILS_SCHEMA: Readonly<Record<string, unknown>> = Object.freeze({
    type: "object",
    required: ["type", "title", "status"],
    properties: {
      type: { type: "string", format: "uri" },
      title: { type: "string" },
      status: { type: "integer" },
      detail: { type: "string" },
      instance: { type: "string" },
    },
    additionalProperties: true,
  });

  static generate(input: {
    readonly title: string;
    readonly version: string;
    readonly contracts: readonly ContractIrEntry[];
    readonly servers?: ReadonlyArray<{ readonly url: string; readonly description?: string }>;
    readonly securitySchemes?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  }): Readonly<Record<string, unknown>> {
    const paths: Record<string, Record<string, unknown>> = {};
    const problemContent = {
      "application/problem+json": { schema: OpenApiGenerator.#PROBLEM_DETAILS_SCHEMA },
    };

    for (const contract of input.contracts) {
      if (contract.protocol !== "http" && contract.protocol !== "sse") {
        continue;
      }

      const pathParamNames = new Set<string>();
      for (const match of contract.path.matchAll(OpenApiGenerator.#PATH_PARAM_REGEX)) {
        const paramName = match[1];
        if (paramName !== undefined) {
          pathParamNames.add(paramName);
        }
      }

      const openApiPath = contract.path.replaceAll(OpenApiGenerator.#PATH_PARAM_REGEX, "{$1}");
      if (OpenApiGenerator.#DANGEROUS_KEYS.has(openApiPath)) {
        continue;
      }

      const defaultMethod = contract.protocol === "sse" ? "GET" : "POST";
      const methodKey = (contract.method ?? defaultMethod).toLowerCase();
      if (OpenApiGenerator.#DANGEROUS_KEYS.has(methodKey)) {
        continue;
      }

      let pathEntry: Record<string, unknown>;
      if (Object.hasOwn(paths, openApiPath)) {
        pathEntry = paths[openApiPath] ?? {};
      } else {
        pathEntry = {};
        paths[openApiPath] = pathEntry;
      }

      const isBodyMethod = methodKey === "post" || methodKey === "put" || methodKey === "patch";
      const isQueryMethod = methodKey === "get" || methodKey === "delete";
      const inputProps = contract.input.kind === "object" ? contract.input.properties : undefined;

      const parameters: Array<Readonly<Record<string, unknown>>> = [];
      for (const paramName of pathParamNames) {
        const propIr =
          inputProps !== undefined && Object.hasOwn(inputProps, paramName)
            ? inputProps[paramName]
            : undefined;
        parameters.push({
          name: paramName,
          in: "path",
          required: true,
          ...(propIr?.description === undefined ? {} : { description: propIr.description }),
          ...(propIr?.deprecatedSunsetDate === undefined ? {} : { deprecated: true }),
          schema: propIr === undefined ? { type: "string" } : JsonSchemaGenerator.fromIr(propIr),
        });
      }

      if (isQueryMethod && inputProps !== undefined) {
        for (const [propName, propIr] of Object.entries(inputProps)) {
          if (pathParamNames.has(propName)) {
            continue;
          }
          parameters.push({
            name: propName,
            in: "query",
            required: !propIr.optional,
            ...(propIr.description === undefined ? {} : { description: propIr.description }),
            ...(propIr.deprecatedSunsetDate === undefined ? {} : { deprecated: true }),
            schema: JsonSchemaGenerator.fromIr(propIr),
          });
        }
      }

      const successMediaType =
        contract.protocol === "sse" ? "text/event-stream" : "application/json";

      const responses: Record<string, unknown> = {
        "200": {
          description: "Success",
          content: { [successMediaType]: { schema: JsonSchemaGenerator.fromIr(contract.output) } },
        },
        "400": {
          description: "ValidationFault (RFC 9457 Problem Details)",
          content: problemContent,
        },
        "401": {
          description: "AuthorizationFault (RFC 9457 Problem Details)",
          content: problemContent,
        },
      };
      if (contract.errors.length > 0) {
        responses["422"] = {
          description: `DomainConflict: ${contract.errors.join(", ")}`,
          content: problemContent,
        };
      }

      pathEntry[methodKey] = {
        operationId: contract.name,
        ...(contract.description === undefined ? {} : { description: contract.description }),
        ...(contract.deprecatedSunsetDate === undefined
          ? {}
          : { deprecated: true, "x-sunset": contract.deprecatedSunsetDate }),
        ...(parameters.length > 0 ? { parameters } : {}),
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

    return {
      openapi: "3.1.0",
      info: { title: input.title, version: input.version },
      ...(input.servers !== undefined && input.servers.length > 0
        ? { servers: input.servers }
        : {}),
      paths,
      ...(input.securitySchemes !== undefined
        ? { components: { securitySchemes: input.securitySchemes } }
        : {}),
    };
  }
}
