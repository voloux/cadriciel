import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { TransactionalOutboxService } from "../outbox/transactional_outbox_service.js";
import type { ResiliencePipeline } from "../resilience/resilience_pipeline.js";
import type { SagaCoordinator } from "../saga/saga_coordinator.js";
import type { UnitOfWorkRunner } from "../uow/unit_of_work_runner.js";

export interface ServiceContext<TDeps> {
  readonly deps: TDeps;
  readonly tx: UnitOfWorkRunner;
  readonly events: TransactionalOutboxService;
  readonly queues: TransactionalOutboxService;
  readonly saga: SagaCoordinator;
  readonly resilience: ResiliencePipeline;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
}
