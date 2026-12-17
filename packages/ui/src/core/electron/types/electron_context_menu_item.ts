export interface ElectronContextMenuItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly separator?: boolean | undefined;
}
