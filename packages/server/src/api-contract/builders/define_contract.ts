import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ContractDef } from "../types/contract_def.js";
import type { ContractProtocol } from "../types/contract_protocol.js";

export function defineContract<
  TInput extends AnySchemaNode,
  TOutput extends AnySchemaNode,
  const TErrors extends readonly string[],
  const TProtocol extends ContractProtocol,
>(
  def: ContractDef<TInput, TOutput, TErrors, TProtocol>,
): ContractDef<TInput, TOutput, TErrors, TProtocol> {
  return Object.freeze(def);
}
