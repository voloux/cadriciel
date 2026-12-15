export interface FilterFacet {
  readonly id: string;
  readonly label: string;
  readonly options?: readonly string[] | undefined;
}
