export interface ElectronTestOptions {
  readonly url?: string | undefined;
  readonly userAgent?: string | undefined;
  readonly platform?: string | undefined;
  readonly electronBridge?: Readonly<Record<string, unknown>> | undefined;
}
