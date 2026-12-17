export type ContractAuthPolicy =
  | {
      readonly required: true;
      readonly scopes?: readonly string[];
      readonly roles?: readonly string[];
      readonly tokenSuite?: string;
      readonly methods?: ReadonlyArray<"ml-dsa-jwt" | "opaque-token" | "mtls" | "api-key" | "oidc">;
    }
  | { readonly required: false; readonly public: true; readonly auditJustification: string };
