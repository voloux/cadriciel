import type { AclMapper } from "../types/acl_mapper.js";

export function defineAclMapper<TInputDto, TDomain, TOutputDto, TError>(
  mapper: AclMapper<TInputDto, TDomain, TOutputDto, TError>,
): AclMapper<TInputDto, TDomain, TOutputDto, TError> {
  return Object.freeze(mapper);
}
