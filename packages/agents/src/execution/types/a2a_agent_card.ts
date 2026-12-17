export interface A2aAgentCard {
  readonly agentId: string;
  readonly version: string;
  readonly protocolVersion: "a2a-v1.0";
  readonly endpointUri: string;
  readonly nhiIdentity: string;
  readonly mtlsThumbprint: string;
  readonly capabilities: readonly string[];
  readonly supportedScopes: readonly string[];
  readonly signature: string;
}
