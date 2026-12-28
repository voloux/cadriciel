/** A row of a `List`, whether the items come in sections or not. */
export interface ListEntry<T = unknown> {
  readonly item: T;
  readonly key: string;
  /** The index `renderItem` receives, which starts again in every section. */
  readonly itemIndex: number;
}
