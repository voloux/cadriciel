export type Infer<TSchema> = TSchema extends { readonly _phantomOutput?: () => infer TOutput }
  ? TOutput
  : never;
