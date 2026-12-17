import type { Infer } from "./infer.js";
import type { SchemaShape } from "./schema_shape.js";

export type InferObjectShape<TShape extends SchemaShape> = {
  readonly [K in keyof TShape as undefined extends Infer<TShape[K]> ? never : K]: Infer<TShape[K]>;
} & {
  readonly [K in keyof TShape as undefined extends Infer<TShape[K]> ? K : never]?: Exclude<
    Infer<TShape[K]>,
    undefined
  >;
};
