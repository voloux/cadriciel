import { createToken } from "../../di/index.js";
import { schema } from "../../schema-engine/index.js";

import type { InferObjectShape, SchemaShape } from "../../schema-engine/index.js";
import type { SettingsDefinition } from "../types/settings_definition.js";

export function defineSettings<TShape extends SchemaShape>(
  namespace: string,
  shape: TShape,
): SettingsDefinition<TShape> {
  const objectSchema = schema.object(shape);
  const token = createToken<InferObjectShape<TShape>>(`settings.${namespace}`);
  return Object.freeze({
    name: `settings:${namespace}`,
    namespace,
    token,
    lifecycle: "singleton",
    schema: objectSchema,
  });
}
