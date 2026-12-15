export interface TreeNodeInput {
  readonly id: string;
  readonly children?: readonly TreeNodeInput[] | undefined;
}
