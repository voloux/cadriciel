export interface TransportRequest {
  readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string>>;
  readonly params: Readonly<Record<string, string>>;
  readonly body: unknown;
  readonly rawBody?: Uint8Array | undefined;
  readonly rawBodyBytes: number;
  readonly remoteIp: string;
  readonly clientCertSubject?: string;
  readonly signal: AbortSignal;
}
