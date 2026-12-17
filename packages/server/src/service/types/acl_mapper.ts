import type { Result } from "../../result-pipeline/index.js";

export interface AclMapper<TInputDto, TDomain, TOutputDto, TError> {
  readonly toDomain: (dto: TInputDto) => Result<TDomain, TError>;
  readonly toDto: (domain: TDomain) => TOutputDto;
}
