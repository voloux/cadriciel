export interface FileUploadCandidate {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly previewUrl?: string | undefined;
}
