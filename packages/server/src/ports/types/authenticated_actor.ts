export interface AuthenticatedActor {
  readonly subjectId: string;
  readonly scopes: readonly string[];
  readonly roles: readonly string[];
  readonly authMethod: "ml-dsa-jwt" | "opaque-token" | "mtls" | "api-key" | "oidc" | "anonymous";
  readonly attributes: Readonly<Record<string, unknown>>;
}
