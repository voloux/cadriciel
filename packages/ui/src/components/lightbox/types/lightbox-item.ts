export interface LightboxItem {
  readonly id?: string | undefined;
  readonly src: string;
  readonly alt: string;
  readonly caption?: string | undefined;
  readonly thumbnailSrc?: string | undefined;
}
