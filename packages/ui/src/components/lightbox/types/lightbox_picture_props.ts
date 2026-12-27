export interface LightboxPictureProps {
  readonly src: string;
  readonly alt: string;
  readonly animation: string | undefined;
  /** The height that the window has for the picture. */
  readonly roomHeight: string;
  readonly testId: string | undefined;
}
