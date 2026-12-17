export interface RpcClientCompilerOptions {
  readonly packageName: string;
  readonly runtimePackageSpecifier?: string;
  readonly strictDtoCollisions?: boolean;
}
