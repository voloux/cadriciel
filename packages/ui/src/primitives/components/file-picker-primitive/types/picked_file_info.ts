export interface PickedFileInfo {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly path?: string | undefined;
  readonly raw?: unknown;
}
