export interface FileUploadCandidate {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly previewUrl?: string | undefined;
  /**
   * The file itself, to read or upload it. Missing when it was chosen in the file dialog of an
   * Electron app, which only tells the `path`.
   */
  readonly file?: File | undefined;
  /** Where the file lies on the disk, in Electron apps whose adapter tells it. */
  readonly path?: string | undefined;
}
