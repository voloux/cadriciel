export interface AgUiUserAction {
  readonly actionType:
    | "APPROVAL_RESPONSE"
    | "USER_MESSAGE"
    | "UI_ACTION"
    | "CANCEL_RUN"
    | "TAKEOVER_REQUEST";
  readonly runId: string;
  readonly actorUserId: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly timestampMs: number;
}
