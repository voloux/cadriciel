export interface DataTableExpandButtonProps {
  readonly ariaLabel: string;
  readonly isExpanded: boolean;
  readonly size: number;
  readonly tabIndex?: number | undefined;
  readonly testId?: string | undefined;
  readonly onPress: () => void;
}
