export interface StandardSchemaLike {
  readonly "~standard"?: { readonly validate: (value: unknown) => unknown } | undefined;
}
