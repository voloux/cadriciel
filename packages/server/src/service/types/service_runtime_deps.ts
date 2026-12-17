import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { BoundaryInstrumentor } from "../../observability/index.js";
import type { BrokerPort, RelationalStorePort, TransactionPort } from "../../ports/index.js";
import type { ResiliencePipeline } from "../resilience/resilience_pipeline.js";
import type { SagaCoordinator } from "../saga/saga_coordinator.js";

export interface ServiceRuntimeDeps {
  readonly transactionPort: TransactionPort;
  readonly database: RelationalStorePort;
  readonly broker: BrokerPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly instrumentor?: BoundaryInstrumentor;
  readonly saga?: SagaCoordinator;
  readonly resilience?: ResiliencePipeline;
}
