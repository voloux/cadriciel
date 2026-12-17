import { SchemaNodeEngine } from "../../../schema-engine/index.js";
import { ZeroNodeBundleAuditor } from "./zero_node_bundle_auditor.js";

import type { ServiceCatalogDef } from "../../../api-contract/index.js";
import type { SchemaIrNode } from "../../../schema-engine/index.js";
import type { CompiledClientPackage } from "../types/compiled_client_package.js";
import type { RpcClientCompilerOptions } from "../types/rpc_client_compiler_options.js";

export class RpcClientCompiler {
  static compile(
    catalog: ServiceCatalogDef,
    options: RpcClientCompilerOptions,
  ): CompiledClientPackage {
    const runtimeImport = options.runtimePackageSpecifier ?? "@voloux/server/rpc-runtime";
    const pascalCatalog = RpcClientCompiler.#toPascalCase(catalog.name);
    const namedDtos = new Map<string, SchemaIrNode>();
    const typeLines: string[] = [
      `import type { RpcCallOptions, RpcError, RpcResult } from "${runtimeImport}";`,
      "",
      "export type TransportError = RpcError<string>;",
      "",
    ];
    const validatorLines: string[] = [
      "export interface ClientValidationIssue { readonly path: string; readonly message: string; }",
      "",
    ];
    const mockLines: string[] = [
      `import type { ${pascalCatalog}Client } from "./client.js";`,
      "",
      `export function createMock${pascalCatalog}Client(overrides: Partial<${pascalCatalog}Client> = {}): ${pascalCatalog}Client {`,
      `  const client: Record<string, unknown> = {`,
      `    withThrow: () => client,`,
      `    withResult: () => client,`,
      `    ...overrides,`,
      `  };`,
      `  return client as unknown as ${pascalCatalog}Client;`,
      "}",
      "",
    ];

    const clientMethods: string[] = [];
    const clientInterfaceMethods: string[] = [];
    const operationMetadata: Record<string, unknown> = {};

    for (const [opName, contract] of Object.entries(catalog.operations)) {
      const pascalOp = RpcClientCompiler.#toPascalCase(opName);
      const inputIr = SchemaNodeEngine.toIr(contract.input, { stripServerOnlyMetadata: true });
      const outputIr = SchemaNodeEngine.toIr(contract.output, { stripServerOnlyMetadata: true });
      RpcClientCompiler.#collectNamedDtos(inputIr, namedDtos);
      RpcClientCompiler.#collectNamedDtos(outputIr, namedDtos);

      const paramsType = `${pascalOp}Params`;
      const outputType = `${pascalOp}Output`;
      const errorType = `${pascalOp}Error`;
      const errorUnion =
        contract.errors.length === 0
          ? "never"
          : contract.errors.map((code) => JSON.stringify(code)).join(" | ");

      typeLines.push(
        `export type ${paramsType} = ${RpcClientCompiler.#emitTsType(inputIr, false)};`,
        `export type ${outputType} = ${RpcClientCompiler.#emitTsType(outputIr, false)};`,
        `export type ${errorType} = ${errorUnion};`,
        "",
      );

      validatorLines.push(
        `export const ${opName}InputSchema = ${JSON.stringify(inputIr)} as const;`,
      );

      operationMetadata[opName] = {
        protocol: contract.protocol,
        method: contract.method ?? "POST",
        path: contract.path,
        idempotencyRequired: contract.idempotency?.required === true,
      };

      if (contract.protocol === "ws" || contract.protocol === "sse") {
        clientInterfaceMethods.push(
          `  readonly ${opName}: (params: ${paramsType}, options?: RpcCallOptions) => AsyncIterable<${outputType}>;`,
        );
        clientMethods.push(
          `    ${opName}: (params: ${paramsType}, options?: RpcCallOptions) => transport.stream!({ protocol: ${JSON.stringify(contract.protocol)}, path: ${JSON.stringify(contract.path)}, params, headers: baseHeaders, options }) as AsyncIterable<${outputType}>,`,
        );
      } else {
        clientInterfaceMethods.push(
          `  readonly ${opName}: (params: ${paramsType}, options?: RpcCallOptions) => Promise<RpcResult<${outputType}, ${errorType}>>;`,
        );
        clientMethods.push(
          `    ${opName}: async (params: ${paramsType}, options?: RpcCallOptions): Promise<RpcResult<${outputType}, ${errorType}>> => transport.send({ protocol: ${JSON.stringify(contract.protocol)}, method: ${JSON.stringify(contract.method ?? "POST")}, path: ${JSON.stringify(contract.path)}, params, headers: await resolveHeaders(), idempotencyRequired: ${contract.idempotency?.required === true ? "true" : "false"}, options }) as Promise<RpcResult<${outputType}, ${errorType}>>,`,
        );
      }
    }

    const dtoLines: string[] = [];
    for (const [dtoName, dtoIr] of namedDtos) {
      dtoLines.push(
        `export interface ${dtoName} ${RpcClientCompiler.#emitTsType(dtoIr, true)}`,
        "",
      );
    }

    const typesTs = [...typeLines.slice(0, 4), ...dtoLines, ...typeLines.slice(4)].join("\n");

    const clientTs = [
      `import { WebFetchRpcTransport } from "${runtimeImport}";`,
      `import type { RpcCallOptions, RpcClientConfig, RpcResult } from "${runtimeImport}";`,
      `import type {`,
      ...Object.keys(catalog.operations).flatMap((op) => {
        const p = RpcClientCompiler.#toPascalCase(op);
        return [`  ${p}Params,`, `  ${p}Output,`, `  ${p}Error,`];
      }),
      `} from "./types.js";`,
      "",
      `export interface ${pascalCatalog}Client {`,
      ...clientInterfaceMethods,
      "}",
      "",
      `export const ${catalog.name}Operations = ${JSON.stringify(operationMetadata, null, 2)} as const;`,
      "",
      `export function create${pascalCatalog}Client(config: RpcClientConfig): ${pascalCatalog}Client {`,
      `  const transport = config.transport ?? new WebFetchRpcTransport({ baseUrl: config.baseUrl, defaultTimeoutMs: config.defaultTimeoutMs, fetchImpl: config.fetchImpl });`,
      `  const baseHeaders: Record<string, string> = { ...(config.headers ?? {}) };`,
      `  const resolveHeaders = async (): Promise<Record<string, string>> => {`,
      `    const next: Record<string, string> = { ...baseHeaders };`,
      `    if (config.auth !== undefined) {`,
      `      const auth = await config.auth();`,
      `      if (auth.type === "bearer") { next["authorization"] = \`Bearer \${auth.token}\`; }`,
      `      if (auth.type === "api-key") { next["x-api-key"] = auth.key; }`,
      `    }`,
      `    return next;`,
      `  };`,
      `  return {`,
      ...clientMethods,
      `  };`,
      "}",
      "",
    ].join("\n");

    const indexTs = [
      `export { create${pascalCatalog}Client, ${catalog.name}Operations } from "./client.js";`,
      `export type * from "./types.js";`,
      `export type { ${pascalCatalog}Client } from "./client.js";`,
      "",
    ].join("\n");

    const packageJson = JSON.stringify(
      {
        name: options.packageName,
        version: catalog.version,
        type: "module",
        sideEffects: false,
        exports: {
          ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
          "./validators": { types: "./dist/validators.d.ts", default: "./dist/validators.js" },
          "./testing": { types: "./dist/testing.d.ts", default: "./dist/testing.js" },
        },
      },
      null,
      2,
    );

    const files: Readonly<Record<string, string>> = {
      "package.json": packageJson,
      "src/index.ts": indexTs,
      "src/types.ts": typesTs,
      "src/client.ts": clientTs,
      "src/validators.ts": validatorLines.join("\n"),
      "src/testing.ts": mockLines.join("\n"),
    };

    const audit = ZeroNodeBundleAuditor.audit(files);
    return {
      packageName: options.packageName,
      version: catalog.version,
      files,
      exportedDtoNames: [...namedDtos.keys()].toSorted(),
      zeroNodeAuditPassed: audit.passed,
    };
  }

  static #collectNamedDtos(ir: SchemaIrNode, acc: Map<string, SchemaIrNode>): void {
    if (ir.kind === "object" && ir.name !== undefined && !acc.has(ir.name)) {
      acc.set(ir.name, ir);
    }
    for (const prop of Object.values(ir.properties ?? {})) {
      RpcClientCompiler.#collectNamedDtos(prop, acc);
    }
    if (ir.element !== undefined) {
      RpcClientCompiler.#collectNamedDtos(ir.element, acc);
    }
    if (ir.valueSchema !== undefined) {
      RpcClientCompiler.#collectNamedDtos(ir.valueSchema, acc);
    }
    for (const variant of ir.variants ?? []) {
      RpcClientCompiler.#collectNamedDtos(variant, acc);
    }
  }

  static #emitTsType(ir: SchemaIrNode, inlineNamedBody: boolean): string {
    if (ir.kind === "object" && ir.name !== undefined && !inlineNamedBody) {
      return ir.nullable ? `${ir.name} | null` : ir.name;
    }
    let core: string;
    switch (ir.kind) {
      case "string": {
        core = "string";
        break;
      }
      case "number":
      case "integer": {
        core = "number";
        break;
      }
      case "boolean": {
        core = "boolean";
        break;
      }
      case "literal": {
        core = JSON.stringify(ir.literalValue);
        break;
      }
      case "enum": {
        const values = ir.enumValues ?? [];
        core = values.length === 0 ? "never" : values.map((val) => JSON.stringify(val)).join(" | ");
        break;
      }
      case "array": {
        const elem =
          ir.element === undefined ? "unknown" : RpcClientCompiler.#emitTsType(ir.element, false);
        core = `readonly (${elem})[]`;
        break;
      }
      case "record": {
        const val =
          ir.valueSchema === undefined
            ? "unknown"
            : RpcClientCompiler.#emitTsType(ir.valueSchema, false);
        core = `Readonly<Record<string, ${val}>>`;
        break;
      }
      case "union": {
        const variants = ir.variants ?? [];
        core =
          variants.length === 0
            ? "never"
            : variants.map((v) => RpcClientCompiler.#emitTsType(v, false)).join(" | ");
        break;
      }
      case "object": {
        const props = Object.entries(ir.properties ?? {}).map(([key, propIr]) => {
          const opt = propIr.optional ? "?" : "";
          const propType = RpcClientCompiler.#emitTsType(propIr, false);
          return `  readonly ${key}${opt}: ${propType};`;
        });
        core = `{\n${props.join("\n")}\n}`;
        break;
      }
    }
    return ir.nullable ? `(${core}) | null` : core;
  }

  static #toPascalCase(value: string): string {
    return value
      .split(/[^a-zA-Z0-9]+/)
      .filter((part) => part.length > 0)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join("");
  }
}
