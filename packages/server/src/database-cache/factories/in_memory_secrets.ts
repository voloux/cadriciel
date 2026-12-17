import { InMemorySecretsAdapter } from "../adapters/in_memory_secrets_adapter.js";

import type { ClockPort } from "../../domain/index.js";

export function inMemorySecrets(
  initial?: Readonly<Record<string, string>>,
  clock?: ClockPort,
): InMemorySecretsAdapter {
  return new InMemorySecretsAdapter(initial, clock);
}
