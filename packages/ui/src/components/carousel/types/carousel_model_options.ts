export interface CarouselModelOptions {
  readonly slideIds: readonly string[];
  readonly initialIndex?: number | undefined;
  readonly index?: number | undefined;
  readonly loop?: boolean | undefined;
}
