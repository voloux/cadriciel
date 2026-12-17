import type { Brand } from "./brand.js";

export type EntityId<TEntity extends string> = Brand<string, TEntity>;
