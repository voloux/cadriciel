import type { ContractDef } from "../../api-contract/index.js";
import type { ModuleDescriptor } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode, Infer } from "../../schema-engine/index.js";
import type { ControllerContext } from "./controller_context.js";
import type { ControllerErrorUnion } from "./controller_error_union.js";

export interface ControllerDefinition<
  TInput extends AnySchemaNode = AnySchemaNode,
  TOutput extends AnySchemaNode = AnySchemaNode,
  TErrors extends readonly string[] = readonly string[],
  TDeps extends Readonly<Record<string, ModuleDescriptor>> = Readonly<
    Record<string, ModuleDescriptor>
  >,
> {
  readonly name: string;
  readonly contract: ContractDef<TInput, TOutput, TErrors>;
  readonly inject: TDeps;
  readonly authorize?: (ctx: {
    readonly actor: ControllerContext<
      unknown,
      Readonly<Record<string, unknown>>
    >["context"]["actor"];
    readonly tenantId: string | null;
    readonly input: unknown;
  }) => Promise<boolean> | boolean;
  readonly successStatusCode?: number;
  readonly handle: (
    ctx: ControllerContext<unknown, Readonly<Record<string, unknown>>>,
  ) => Promise<Result<Infer<TOutput>, ControllerErrorUnion<TErrors>>>;
  readonly stream?: (
    ctx: ControllerContext<unknown, Readonly<Record<string, unknown>>>,
  ) => AsyncIterable<Infer<TOutput>>;
}
