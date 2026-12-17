export interface ActionSheetSyncOptions {
  readonly open: boolean;
  readonly closeOnBackdropPress: boolean;
  readonly onCancel?: (() => void) | undefined;
  readonly onOpenChange: (open: boolean) => void;
}
