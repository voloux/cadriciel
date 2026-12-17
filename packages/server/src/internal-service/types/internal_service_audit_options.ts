export interface InternalServiceAuditOptions {
  readonly auditOnError?: boolean | undefined;
  readonly failOnAuditError?: boolean | undefined;
  readonly extractEntityId?:
    | ((methodName: string, args: readonly unknown[], output: unknown) => string)
    | undefined;
  readonly redactPayload?: boolean | undefined;
}
