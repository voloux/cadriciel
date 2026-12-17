export interface ListSection<T = unknown> {
  readonly id: string;
  readonly title: string;
  readonly items: readonly T[];
}
