import type { ContractDef } from "../../api-contract/index.js";
import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode, Infer } from "../../schema-engine/index.js";
import type { ControllerContext } from "../types/controller_context.js";
import type { ControllerDefinition } from "../types/controller_definition.js";
import type { ControllerErrorUnion } from "../types/controller_error_union.js";

export function defineController<
  TInput extends AnySchemaNode,
  TOutput extends AnySchemaNode,
  const TErrors extends readonly string[],
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
>(config: {
  readonly name?: string;
  readonly contract: ContractDef<TInput, TOutput, TErrors>;
  readonly inject: TDeps;
  readonly successStatusCode?: number;
  readonly authorize?: (ctx: {
    readonly actor: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>["context"]["actor"];
    readonly tenantId: string | null;
    readonly input: Infer<TInput>;
  }) => Promise<boolean> | boolean;
  readonly handle: (
    ctx: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>,
  ) => Promise<Result<Infer<TOutput>, ControllerErrorUnion<TErrors>>>;
  readonly stream?: (
    ctx: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>,
  ) => AsyncIterable<Infer<TOutput>>;
}): ControllerDefinition<TInput, TOutput, TErrors, TDeps> {
  const rawName =
    config.name ?? config.contract.name ?? `${config.contract.protocol}:${config.contract.path}`;
  const name = rawName.trim();
  if (name.length === 0) {
    throw new RangeError("Controller name must be a non-empty string.");
  }

  if (
    config.successStatusCode !== undefined &&
    (!Number.isInteger(config.successStatusCode) ||
      config.successStatusCode < 100 ||
      config.successStatusCode > 599)
  ) {
    throw new RangeError(
      "Controller successStatusCode must be an integer HTTP status code between 100 and 599.",
    );
  }

  const requiredDepKeys = Object.keys(config.inject);
  const inputAllowsUndefined =
    config.contract.input.metadata.optional || config.contract.input.metadata.hasDefault;

  const isTypedInput = (val: unknown): val is Infer<TInput> =>
    val !== undefined || inputAllowsUndefined;

  const isTypedDeps = (val: unknown): val is ResolveDeps<TDeps> => {
    if (typeof val !== "object" || val === null) {
      return false;
    }
    for (const key of requiredDepKeys) {
      if (!Object.hasOwn(val, key)) {
        return false;
      }
      const descriptor = Object.getOwnPropertyDescriptor(val, key);
      if (descriptor?.value === undefined) {
        return false;
      }
    }
    return true;
  };

  const authorizeFn = config.authorize;
  const authorize =
    authorizeFn === undefined
      ? undefined
      : (ctx: {
          readonly actor: ControllerContext<
            unknown,
            Readonly<Record<string, unknown>>
          >["context"]["actor"];
          readonly tenantId: string | null;
          readonly input: unknown;
        }): Promise<boolean> | boolean => {
          if (!isTypedInput(ctx.input)) {
            return false;
          }
          return authorizeFn({ actor: ctx.actor, tenantId: ctx.tenantId, input: ctx.input });
        };

  const handle = async (
    ctx: ControllerContext<unknown, Readonly<Record<string, unknown>>>,
  ): Promise<Result<Infer<TOutput>, ControllerErrorUnion<TErrors>>> => {
    if (!isTypedInput(ctx.input) || !isTypedDeps(ctx.deps)) {
      throw new Error(`Invalid controller runtime context for "${name}".`);
    }
    return config.handle({
      input: ctx.input,
      deps: ctx.deps,
      context: ctx.context,
      request: ctx.request,
    });
  };

  const streamFn = config.stream;
  const stream =
    streamFn === undefined
      ? undefined
      : (
          ctx: ControllerContext<unknown, Readonly<Record<string, unknown>>>,
        ): AsyncIterable<Infer<TOutput>> => {
          if (!isTypedInput(ctx.input) || !isTypedDeps(ctx.deps)) {
            throw new Error(`Invalid controller stream context for "${name}".`);
          }
          return streamFn({
            input: ctx.input,
            deps: ctx.deps,
            context: ctx.context,
            request: ctx.request,
          });
        };

  return Object.freeze({
    name,
    contract: config.contract,
    inject: config.inject,
    ...(config.successStatusCode === undefined
      ? {}
      : { successStatusCode: config.successStatusCode }),
    ...(authorize === undefined ? {} : { authorize }),
    handle,
    ...(stream === undefined ? {} : { stream }),
  });
}
