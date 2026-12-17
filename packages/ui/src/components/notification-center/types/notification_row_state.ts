export interface NotificationRowState {
  readonly archiving: boolean;
  readonly rowHovered: boolean;
  readonly actionFocused: boolean;
  readonly hoveredButton: "read" | "archive" | null;
}
