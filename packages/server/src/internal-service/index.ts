export { InMemoryEntityAuthorization } from "./authorization/in_memory_entity_authorization.js";
export { defineInternalService } from "./builders/define_internal_service.js";
export { DistributedLockManager } from "./concurrency/distributed_lock_manager.js";

export type { DistributedLockOptions } from "./types/distributed_lock_options.js";
export type { InternalServiceConfig } from "./types/internal_service_config.js";
export type { InternalServiceContext } from "./types/internal_service_context.js";
export type { InternalServiceDescriptor } from "./types/internal_service_descriptor.js";
export type { InternalServiceRuntimeDeps } from "./types/internal_service_runtime_deps.js";
