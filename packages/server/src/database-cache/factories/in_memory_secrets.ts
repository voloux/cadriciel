import { InMemorySecretsAdapter } from "../adapters/in_memory_secrets_adapter.js";

export function inMemorySecrets(
  initial?: Readonly<Record<string, string>>,
): InMemorySecretsAdapter {
  return new InMemorySecretsAdapter(initial);
}
