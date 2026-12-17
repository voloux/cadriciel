export interface InjectionToken<TValue = unknown> {
  readonly id: symbol;
  readonly name: string;
  readonly _phantomValue?: () => TValue;
}
