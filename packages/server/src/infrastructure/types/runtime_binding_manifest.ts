export interface RuntimeBindingManifest {
  readonly serviceName: string;
  readonly environment: string;
  readonly cloud: string;
  readonly bindings: Readonly<
    Record<
      string,
      {
        readonly kind: string;
        readonly resourceId: string;
        readonly endpoint: string;
        readonly secretPath?: string;
      }
    >
  >;
  readonly signatureSha256: string;
}
