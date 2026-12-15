export interface TableOfContentsItem {
  readonly id: string;
  readonly label: string;
  readonly depth: number;
  readonly href?: string | undefined;
}
