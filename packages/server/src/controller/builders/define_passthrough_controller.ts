import { defineController } from "./define_controller.js";

import type { ContractDef } from "../../api-contract/index.js";
import type { ModuleDescriptor } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode, Infer } from "../../schema-engine/index.js";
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
    handle: async ({ input, deps }) => deps.service[config.method](input),
  });
}
