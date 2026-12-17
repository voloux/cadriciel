import { defineController } from "./define_controller.js";

import type { ContractDef } from "../../api-contract/index.js";
import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode, Infer } from "../../schema-engine/index.js";
import type { ControllerContext } from "../types/controller_context.js";
import type { ControllerDefinition } from "../types/controller_definition.js";
import type { ControllerErrorUnion } from "../types/controller_error_union.js";

export function definePassthroughController<
  TInput extends AnySchemaNode,
  TOutput extends AnySchemaNode,
  const TErrors extends readonly string[],
  TMethodName extends string,
  TService extends Readonly<
    Record<
      TMethodName,
      (input: Infer<TInput>) => Promise<Result<Infer<TOutput>, ControllerErrorUnion<TErrors>>>
    >
  >,
>(config: {
  readonly name?: string;
  readonly contract: ContractDef<TInput, TOutput, TErrors>;
  readonly service: ModuleDescriptor<TService>;
  readonly method: TMethodName;
  readonly successStatusCode?: number;
  readonly authorize?: (ctx: {
    readonly actor: ControllerContext<
      Infer<TInput>,
      ResolveDeps<{ readonly service: ModuleDescriptor<TService> }>
    >["context"]["actor"];
    readonly tenantId: string | null;
    readonly input: Infer<TInput>;
  }) => Promise<boolean> | boolean;
  readonly stream?: (
    ctx: ControllerContext<
      Infer<TInput>,
      ResolveDeps<{ readonly service: ModuleDescriptor<TService> }>
    >,
  ) => AsyncIterable<Infer<TOutput>>;
}): ControllerDefinition<
  TInput,
  TOutput,
  TErrors,
  { readonly service: ModuleDescriptor<TService> }
> {
  return defineController({
    ...(config.name === undefined ? {} : { name: config.name }),
    contract: config.contract,
    inject: { service: config.service },
    ...(config.successStatusCode === undefined
      ? {}
      : { successStatusCode: config.successStatusCode }),
    ...(config.authorize === undefined ? {} : { authorize: config.authorize }),
    handle: async ({ input, deps }) => deps.service[config.method](input),
    ...(config.stream === undefined ? {} : { stream: config.stream }),
  });
}
