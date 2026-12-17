import { SchemaNodeEngine } from "../../../schema-engine/index.js";
import { ZeroNodeBundleAuditor } from "./zero_node_bundle_auditor.js";

import type { ServiceCatalogDef } from "../../../api-contract/index.js";
import type { SchemaIrNode } from "../../../schema-engine/index.js";
import type { CompiledClientPackage } from "../types/compiled_client_package.js";
import type { RpcClientCompilerOptions } from "../types/rpc_client_compiler_options.js";

export class RpcClientCompiler {
  static readonly #RESERVED_OP_NAMES = new Set(["withThrow", "withResult"]);
  static readonly #VALID_IDENT_REGEX = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;
  static readonly #TS_RESERVED_KEYWORDS = new Set([
    "any",
    "as",
    "boolean",
    "break",
    "case",
    "catch",
    "class",
    "const",
    "continue",
    "debugger",
    "default",
    "delete",
    "do",
    "else",
    "enum",
    "export",
    "extends",
    "false",
    "finally",
    "for",
    "function",
    "if",
    "implements",
    "import",
    "in",
    "instanceof",
    "interface",
    "let",
    "never",
    "new",
    "null",
    "number",
    "object",
    "package",
    "private",
    "protected",
    "public",
    "return",
    "static",
    "string",
    "super",
    "switch",
    "symbol",
    "this",
    "throw",
    "true",
    "try",
    "type",
    "typeof",
    "undefined",
    "unknown",
    "var",
    "void",
    "while",
    "with",
    "yield",
  ]);

  static compile(
    catalog: ServiceCatalogDef,
    options: RpcClientCompilerOptions,
  ): CompiledClientPackage {
    for (const opName of Object.keys(catalog.operations)) {
      if (RpcClientCompiler.#RESERVED_OP_NAMES.has(opName)) {
        throw new Error(
          `Service catalog "${catalog.name}" defines reserved operation name "${opName}". Rename the operation so it does not shadow client mode-switching methods.`,
        );
      }
    }

    const runtimeImport = options.runtimePackageSpecifier ?? "@voloux/server/rpc-runtime";
    const strictDtoCollisions = options.strictDtoCollisions ?? true;
    const pascalCatalog = RpcClientCompiler.#toPascalCase(catalog.name, "Service");
    const camelCatalog = RpcClientCompiler.#toCamelCase(catalog.name, "service");

    const namedDtos = new Map<string, { readonly ir: SchemaIrNode; readonly signature: string }>();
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
      `export function createMock${pascalCatalog}Client<TMode extends "result" | "throw" = "result">(`,
      `  overrides: Partial<${pascalCatalog}Client<TMode>> = {},`,
      `): ${pascalCatalog}Client<TMode> {`,
      `  const client: Record<string, unknown> = {`,
      `    withThrow: () => client,`,
      `    withResult: () => client,`,
      `    ...overrides,`,
      `  };`,
      `  return client as unknown as ${pascalCatalog}Client<TMode>;`,
      "}",
      "",
    ];

    const clientMethods: string[] = [];
    const clientInterfaceMethods: string[] = [];
    const importedTypeNames: string[] = [];
    const operationMetadata: Record<string, unknown> = {};
    const usedPascalOps = new Map<string, string>();
    const usedValidatorIdents = new Map<string, string>();

    for (const [opName, contract] of Object.entries(catalog.operations)) {
      const pascalOp = RpcClientCompiler.#allocateUniqueIdent(
        RpcClientCompiler.#toPascalCase(opName, "Operation"),
        opName,
        usedPascalOps,
      );
      const validatorOpIdent = RpcClientCompiler.#allocateUniqueIdent(
        RpcClientCompiler.#toCamelCase(opName, "operation"),
        opName,
        usedValidatorIdents,
      );
      const propKey = RpcClientCompiler.#formatPropertyKey(opName);

      const inputIr = SchemaNodeEngine.toIr(contract.input, { stripServerOnlyMetadata: true });
      const outputIr = SchemaNodeEngine.toIr(contract.output, { stripServerOnlyMetadata: true });
      RpcClientCompiler.#collectNamedDtos(inputIr, namedDtos, strictDtoCollisions, catalog.name);
      RpcClientCompiler.#collectNamedDtos(outputIr, namedDtos, strictDtoCollisions, catalog.name);

      const paramsType = `${pascalOp}Params`;
      const outputType = `${pascalOp}Output`;
      const errorType = `${pascalOp}Error`;
      importedTypeNames.push(paramsType, outputType, errorType);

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
        `export const ${validatorOpIdent}InputSchema = ${JSON.stringify(inputIr)} as const;`,
      );

      const method = (contract.method ?? "POST").toUpperCase();
      operationMetadata[opName] = {
        protocol: contract.protocol,
        method,
        path: contract.path,
        idempotencyRequired: contract.idempotency?.required === true,
      };

      if (contract.protocol === "ws" || contract.protocol === "sse") {
        clientInterfaceMethods.push(
          `  readonly ${propKey}: (params: ${paramsType}, options?: RpcCallOptions) => AsyncIterable<${outputType}>;`,
        );
        clientMethods.push(
          `      ${propKey}: async function* (params: ${paramsType}, options?: RpcCallOptions): AsyncIterable<${outputType}> {`,
          `        if (transport.stream === undefined) {`,
          `          throw new RpcClientError({`,
          `            code: "STREAM_UNSUPPORTED",`,
          `            faultClass: "InternalFault",`,
          `            message: \`Configured RPC transport does not support streaming protocol "${contract.protocol}".\`,`,
          `            statusCode: 501,`,
          `            retryable: false,`,
          `          });`,
          `        }`,
          `        const headerResult = await resolveHeaders();`,
          `        if (!headerResult.ok) {`,
          `          throw new RpcClientError(headerResult.error);`,
          `        }`,
          `        let effectiveHeaders = headerResult.headers;`,
          `        let effectiveParams: unknown = params;`,
          `        let effectiveOptions = options;`,
          `        if (config.onBeforeRequest !== undefined) {`,
          `          const modified = await config.onBeforeRequest({`,
          `            operation: ${JSON.stringify(opName)},`,
          `            protocol: ${JSON.stringify(contract.protocol)},`,
          `            method: "GET",`,
          `            path: ${JSON.stringify(contract.path)},`,
          `            params: effectiveParams,`,
          `            headers: effectiveHeaders,`,
          `            ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),`,
          `          });`,
          `          if (modified !== undefined) {`,
          `            if (modified.headers !== undefined) { effectiveHeaders = normalizeHeaders(modified.headers); }`,
          `            if ("params" in modified) { effectiveParams = modified.params; }`,
          `            if (modified.options !== undefined) { effectiveOptions = modified.options; }`,
          `          }`,
          `        }`,
          `        yield* transport.stream({`,
          `          protocol: ${JSON.stringify(contract.protocol)},`,
          `          path: ${JSON.stringify(contract.path)},`,
          `          params: effectiveParams,`,
          `          headers: effectiveHeaders,`,
          `          ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),`,
          `        }) as AsyncIterable<${outputType}>;`,
          `      },`,
        );
      } else {
        clientInterfaceMethods.push(
          `  readonly ${propKey}: (params: ${paramsType}, options?: RpcCallOptions) => TMode extends "throw" ? Promise<${outputType}> : Promise<RpcResult<${outputType}, ${errorType}>>;`,
        );
        clientMethods.push(
          `      ${propKey}: async (params: ${paramsType}, options?: RpcCallOptions): Promise<unknown> => {`,
          `        return invokeUnary({`,
          `          mode,`,
          `          operation: ${JSON.stringify(opName)},`,
          `          protocol: ${JSON.stringify(contract.protocol)},`,
          `          method: ${JSON.stringify(method)},`,
          `          path: ${JSON.stringify(contract.path)},`,
          `          params,`,
          `          idempotencyRequired: ${contract.idempotency?.required === true ? "true" : "false"},`,
          `          ...(options === undefined ? {} : { options }),`,
          `        });`,
          `      },`,
        );
      }
    }

    const dtoLines: string[] = [];
    for (const [dtoName, entry] of namedDtos) {
      dtoLines.push(
        `export interface ${dtoName} ${RpcClientCompiler.#emitTsType(entry.ir, true)}`,
        "",
      );
    }

    const typesTs = [...typeLines.slice(0, 4), ...dtoLines, ...typeLines.slice(4)].join("\n");

    const typeImportBlock =
      importedTypeNames.length === 0
        ? []
        : [
            `import type {`,
            ...importedTypeNames.map((name) => `  ${name},`),
            `} from "./types.js";`,
          ];

    const clientTs = [
      `import { RpcClientError, WebFetchRpcTransport } from "${runtimeImport}";`,
      `import type { RpcCallOptions, RpcClientConfig, RpcError, RpcResult } from "${runtimeImport}";`,
      ...typeImportBlock,
      "",
      `export interface ${pascalCatalog}Client<TMode extends "result" | "throw" = "result"> {`,
      ...clientInterfaceMethods,
      `  readonly withThrow: () => ${pascalCatalog}Client<"throw">;`,
      `  readonly withResult: () => ${pascalCatalog}Client<"result">;`,
      "}",
      "",
      `export const ${camelCatalog}Operations = ${JSON.stringify(operationMetadata, null, 2)} as const;`,
      "",
      `export function create${pascalCatalog}Client(`,
      `  config: RpcClientConfig & { readonly errorMode: "throw" },`,
      `): ${pascalCatalog}Client<"throw">;`,
      `export function create${pascalCatalog}Client(`,
      `  config: RpcClientConfig,`,
      `): ${pascalCatalog}Client<"result">;`,
      `export function create${pascalCatalog}Client(`,
      `  config: RpcClientConfig,`,
      `): ${pascalCatalog}Client<"result" | "throw"> {`,
      `  const transport = config.transport ?? new WebFetchRpcTransport({`,
      `    baseUrl: config.baseUrl,`,
      `    ...(config.defaultTimeoutMs === undefined ? {} : { defaultTimeoutMs: config.defaultTimeoutMs }),`,
      `    ...(config.maxBackoffMs === undefined ? {} : { maxBackoffMs: config.maxBackoffMs }),`,
      `    ...(config.encoding === undefined ? {} : { encoding: config.encoding }),`,
      `    ...(config.fetchImpl === undefined ? {} : { fetchImpl: config.fetchImpl }),`,
      `  });`,
      `  const normalizeHeaders = (input: Readonly<Record<string, string>> | undefined): Record<string, string> => {`,
      `    const out: Record<string, string> = {};`,
      `    if (input === undefined) { return out; }`,
      `    for (const [key, value] of Object.entries(input)) { out[key.toLowerCase()] = value; }`,
      `    return out;`,
      `  };`,
      `  const nowMonotonicMs = (): number => typeof globalThis.performance?.now === "function" ? globalThis.performance.now() : Date.now();`,
      `  const resolveHeaders = async (): Promise<`,
      `    | { readonly ok: true; readonly headers: Readonly<Record<string, string>> }`,
      `    | { readonly ok: false; readonly error: RpcError }`,
      `  > => {`,
      `    const next = normalizeHeaders(config.headers);`,
      `    if (config.auth !== undefined) {`,
      `      try {`,
      `        const auth = await config.auth();`,
      `        if (auth.type === "bearer") { next["authorization"] = \`Bearer \${auth.token}\`; }`,
      `        if (auth.type === "api-key") { next["x-api-key"] = auth.key; }`,
      `      } catch (caught: unknown) {`,
      `        return {`,
      `          ok: false,`,
      `          error: {`,
      `            code: "AUTH_PROVIDER_ERROR",`,
      `            faultClass: "AuthorizationFault",`,
      `            message: caught instanceof Error && caught.message.length > 0 ? \`RPC auth provider failed: \${caught.message}\` : "RPC auth provider failed.",`,
      `            statusCode: 401,`,
      `            retryable: false,`,
      `          },`,
      `        };`,
      `      }`,
      `    }`,
      `    return { ok: true, headers: next };`,
      `  };`,
      `  const invokeUnary = async (call: {`,
      `    readonly mode: "result" | "throw";`,
      `    readonly operation: string;`,
      `    readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";`,
      `    readonly method: string;`,
      `    readonly path: string;`,
      `    readonly params: unknown;`,
      `    readonly idempotencyRequired: boolean;`,
      `    readonly options?: RpcCallOptions;`,
      `  }): Promise<unknown> => {`,
      `    const finalize = (result: RpcResult<unknown>): unknown => {`,
      `      if (call.mode === "throw") {`,
      `        if (!result.ok) { throw new RpcClientError(result.error); }`,
      `        return result.value;`,
      `      }`,
      `      return result;`,
      `    };`,
      `    const headerResult = await resolveHeaders();`,
      `    if (!headerResult.ok) {`,
      `      return finalize({ ok: false, error: headerResult.error });`,
      `    }`,
      `    let effectiveHeaders = headerResult.headers;`,
      `    let effectiveParams = call.params;`,
      `    let effectiveOptions = call.options;`,
      `    if (config.onBeforeRequest !== undefined) {`,
      `      try {`,
      `        const modified = await config.onBeforeRequest({`,
      `          operation: call.operation,`,
      `          protocol: call.protocol,`,
      `          method: call.method,`,
      `          path: call.path,`,
      `          params: effectiveParams,`,
      `          headers: effectiveHeaders,`,
      `          ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),`,
      `        });`,
      `        if (modified !== undefined) {`,
      `          if (modified.headers !== undefined) { effectiveHeaders = normalizeHeaders(modified.headers); }`,
      `          if ("params" in modified) { effectiveParams = modified.params; }`,
      `          if (modified.options !== undefined) { effectiveOptions = modified.options; }`,
      `        }`,
      `      } catch (caught: unknown) {`,
      `        return finalize({`,
      `          ok: false,`,
      `          error: {`,
      `            code: "REQUEST_INTERCEPTOR_ERROR",`,
      `            faultClass: "InternalFault",`,
      `            message: caught instanceof Error && caught.message.length > 0 ? \`RPC onBeforeRequest interceptor failed: \${caught.message}\` : "RPC onBeforeRequest interceptor failed.",`,
      `            statusCode: 500,`,
      `            retryable: false,`,
      `          },`,
      `        });`,
      `      }`,
      `    }`,
      `    const startedAtMs = nowMonotonicMs();`,
      `    let result = await transport.send({`,
      `      protocol: call.protocol,`,
      `      method: call.method,`,
      `      path: call.path,`,
      `      params: effectiveParams,`,
      `      headers: effectiveHeaders,`,
      `      idempotencyRequired: call.idempotencyRequired,`,
      `      ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),`,
      `    });`,
      `    if (config.onAfterResponse !== undefined) {`,
      `      const durationMs = Math.max(0, nowMonotonicMs() - startedAtMs);`,
      `      try {`,
      `        const modifiedResult = await config.onAfterResponse({`,
      `          operation: call.operation,`,
      `          protocol: call.protocol,`,
      `          method: call.method,`,
      `          path: call.path,`,
      `          params: effectiveParams,`,
      `          headers: effectiveHeaders,`,
      `          ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),`,
      `          result,`,
      `          durationMs,`,
      `        });`,
      `        if (modifiedResult !== undefined) { result = modifiedResult; }`,
      `      } catch (caught: unknown) {`,
      `        return finalize({`,
      `          ok: false,`,
      `          error: {`,
      `            code: "RESPONSE_INTERCEPTOR_ERROR",`,
      `            faultClass: "InternalFault",`,
      `            message: caught instanceof Error && caught.message.length > 0 ? \`RPC onAfterResponse interceptor failed: \${caught.message}\` : "RPC onAfterResponse interceptor failed.",`,
      `            statusCode: 500,`,
      `            retryable: false,`,
      `          },`,
      `        });`,
      `      }`,
      `    }`,
      `    return finalize(result);`,
      `  };`,
      `  const buildMode = <TMode extends "result" | "throw">(mode: TMode): ${pascalCatalog}Client<TMode> => ({`,
      `    withThrow: () => buildMode("throw"),`,
      `    withResult: () => buildMode("result"),`,
      ...clientMethods,
      `  } as unknown as ${pascalCatalog}Client<TMode>);`,
      `  return buildMode(config.errorMode ?? "result");`,
      "}",
      "",
    ].join("\n");

    const indexTs = [
      `export { create${pascalCatalog}Client, ${camelCatalog}Operations } from "./client.js";`,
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
      zeroNodeViolations: audit.violations,
    };
  }

  static #collectNamedDtos(
    ir: SchemaIrNode,
    acc: Map<string, { readonly ir: SchemaIrNode; readonly signature: string }>,
    strictDtoCollisions: boolean,
    catalogName: string,
  ): void {
    if (ir.kind === "object" && ir.name !== undefined) {
      const dtoName = RpcClientCompiler.#toTypeIdentifier(ir.name);
      const signature = RpcClientCompiler.#canonicalDtoSignature(ir);
      const existing = acc.get(dtoName);
      if (existing === undefined) {
        acc.set(dtoName, {
          ir: { ...ir, name: dtoName, optional: false, nullable: false },
          signature,
        });
      } else if (strictDtoCollisions && existing.signature !== signature) {
        throw new Error(
          `Conflicting DTO definitions detected for schema.named("${dtoName}") in service catalog "${catalogName}". Rename one of the schemas or unify their definitions.`,
        );
      }
    }
    for (const prop of Object.values(ir.properties ?? {})) {
      RpcClientCompiler.#collectNamedDtos(prop, acc, strictDtoCollisions, catalogName);
    }
    if (ir.element !== undefined) {
      RpcClientCompiler.#collectNamedDtos(ir.element, acc, strictDtoCollisions, catalogName);
    }
    if (ir.valueSchema !== undefined) {
      RpcClientCompiler.#collectNamedDtos(ir.valueSchema, acc, strictDtoCollisions, catalogName);
    }
    for (const variant of ir.variants ?? []) {
      RpcClientCompiler.#collectNamedDtos(variant, acc, strictDtoCollisions, catalogName);
    }
  }

  static #canonicalDtoSignature(ir: SchemaIrNode): string {
    const normalized = {
      kind: ir.kind,
      passthrough: ir.passthrough ?? false,
      properties: RpcClientCompiler.#canonicalizeValue(ir.properties ?? {}),
    };
    return JSON.stringify(normalized);
  }

  static #canonicalizeValue(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map((item) => RpcClientCompiler.#canonicalizeValue(item));
    }
    if (typeof value === "object" && value !== null) {
      const sorted: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value).toSorted(([left], [right]) => {
        if (left < right) {
          return -1;
        }
        return left > right ? 1 : 0;
      })) {
        if (entry !== undefined) {
          sorted[key] = RpcClientCompiler.#canonicalizeValue(entry);
        }
      }
      return sorted;
    }
    return value;
  }

  static #emitTsType(ir: SchemaIrNode, inlineNamedBody: boolean): string {
    if (ir.kind === "object" && ir.name !== undefined && !inlineNamedBody) {
      const dtoName = RpcClientCompiler.#toTypeIdentifier(ir.name);
      return ir.nullable ? `${dtoName} | null` : dtoName;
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
          return `  readonly ${RpcClientCompiler.#formatPropertyKey(key)}${opt}: ${propType};`;
        });
        core = `{\n${props.join("\n")}\n}`;
        break;
      }
    }
    return ir.nullable ? `(${core}) | null` : core;
  }

  static #formatPropertyKey(key: string): string {
    if (RpcClientCompiler.#VALID_IDENT_REGEX.test(key)) {
      return key;
    }
    return JSON.stringify(key);
  }

  static #toTypeIdentifier(rawName: string): string {
    if (
      RpcClientCompiler.#VALID_IDENT_REGEX.test(rawName) &&
      !RpcClientCompiler.#TS_RESERVED_KEYWORDS.has(rawName)
    ) {
      return rawName;
    }
    return RpcClientCompiler.#toPascalCase(rawName, "Dto");
  }

  static #toPascalCase(value: string, fallback = "Value"): string {
    const joined = value
      .split(/[^a-zA-Z0-9]+/)
      .filter((part) => part.length > 0)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join("");
    if (joined.length === 0) {
      return fallback;
    }
    const candidate = /^[0-9]/.test(joined) ? `${fallback}${joined}` : joined;
    return RpcClientCompiler.#TS_RESERVED_KEYWORDS.has(candidate) ? `${candidate}Type` : candidate;
  }

  static #toCamelCase(value: string, fallback = "value"): string {
    const parts = value.split(/[^a-zA-Z0-9]+/).filter((part) => part.length > 0);
    if (parts.length === 0) {
      return fallback;
    }
    const [first, ...rest] = parts;
    if (first === undefined) {
      return fallback;
    }
    const head = `${first.charAt(0).toLowerCase()}${first.slice(1)}`;
    const tail = rest.map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`).join("");
    const joined = `${head}${tail}`;
    return /^[0-9]/.test(joined) ? `_${joined}` : joined;
  }

  static #allocateUniqueIdent(
    baseIdent: string,
    originalName: string,
    used: Map<string, string>,
  ): string {
    if (!used.has(baseIdent)) {
      used.set(baseIdent, originalName);
      return baseIdent;
    }
    let suffix = 2;
    while (used.has(`${baseIdent}${suffix}`)) {
      suffix += 1;
    }
    const unique = `${baseIdent}${suffix}`;
    used.set(unique, originalName);
    return unique;
  }
}
