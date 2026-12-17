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
  readonly authorize?: (ctx: {
    readonly actor: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>["context"]["actor"];
    readonly tenantId: string | null;
    readonly input: Infer<TInput>;
  }) => boolean;
  readonly handle: (
    ctx: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>,
  ) => Promise<Result<Infer<TOutput>, ControllerErrorUnion<TErrors>>>;
  readonly stream?: (
    ctx: ControllerContext<Infer<TInput>, ResolveDeps<TDeps>>,
  ) => AsyncIterable<Infer<TOutput>>;
}): ControllerDefinition<TInput, TOutput, TErrors, TDeps> {
  const name =
    config.name ?? config.contract.name ?? `${config.contract.protocol}:${config.contract.path}`;
  const isTypedInput = (_val: unknown): _val is Infer<TInput> => name.length > 0;
  const isTypedDeps = (_val: unknown): _val is ResolveDeps<TDeps> => name.length > 0;

  const authorize =
    config.authorize === undefined
      ? undefined
      : (ctx: {
          readonly actor: ControllerContext<
            unknown,
            Readonly<Record<string, unknown>>
          >["context"]["actor"];
          readonly tenantId: string | null;
          readonly input: unknown;
        }): boolean => {
          if (!isTypedInput(ctx.input)) {
            return false;
          }
          return (
            config.authorize?.({ actor: ctx.actor, tenantId: ctx.tenantId, input: ctx.input }) ??
            true
          );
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

  const stream =
    config.stream === undefined
      ? undefined
      : (
          ctx: ControllerContext<unknown, Readonly<Record<string, unknown>>>,
        ): AsyncIterable<Infer<TOutput>> => {
          const streamFn = config.stream;
          if (streamFn === undefined || !isTypedInput(ctx.input) || !isTypedDeps(ctx.deps)) {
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
    ...(authorize === undefined ? {} : { authorize }),
    handle,
    ...(stream === undefined ? {} : { stream }),
  });
}
