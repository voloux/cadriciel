/** A picture that covers the stage around its middle, in pixels of the stage. */
export interface ImageCropCover {
  /** The size of the picture at 100%, where it just covers the stage as long as it is not turned. */
  readonly width: number;
  readonly height: number;
  /** How far the stage reaches from the middle, along the sides of the turned picture. */
  readonly reachX: number;
  readonly reachY: number;
  /** The zoom with which the turned picture just covers the stage. */
  readonly zoom: number;
}
