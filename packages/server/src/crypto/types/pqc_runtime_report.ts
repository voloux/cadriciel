export interface PqcRuntimeReport {
  readonly nodeVersion: string;
  readonly opensslVersion: string;
  readonly meetsNode24Floor: boolean;
  readonly meetsNode22ShimFloor: boolean;
  readonly meetsOpenSslFloor: boolean;
  readonly nativeMlKem768: boolean;
  readonly nativeMlDsa65: boolean;
  readonly nativeSlhDsa: boolean;
  readonly hybridTlsSupported: boolean;
  readonly shimRequired: boolean;
}
