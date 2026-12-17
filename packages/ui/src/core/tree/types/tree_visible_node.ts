export interface TreeVisibleNode {
  readonly id: string;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly expanded: boolean;
}
