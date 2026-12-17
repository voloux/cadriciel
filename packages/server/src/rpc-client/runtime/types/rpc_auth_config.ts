export type RpcAuthConfig =
  | { readonly type: "bearer"; readonly token: string }
  | { readonly type: "api-key"; readonly key: string }
  | { readonly type: "none" };
