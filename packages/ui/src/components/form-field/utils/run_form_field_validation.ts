import type { StandardSchemaLike } from "../types/standard_schema_like.js";

export async function runFormFieldValidation(options: {
  readonly value: unknown;
  readonly schema?: StandardSchemaLike | undefined;
  readonly validate?:
    | ((value: unknown) => string | null | undefined | Promise<string | null | undefined>)
    | undefined;
  readonly nativeValidationMessage?: string | undefined;
}): Promise<string | undefined> {
  const { value, schema, validate, nativeValidationMessage } = options;

  if (nativeValidationMessage !== undefined && nativeValidationMessage.length > 0) {
    return nativeValidationMessage;
  }

  const standard = schema?.["~standard"];
  if (standard !== undefined && typeof standard.validate === "function") {
    const rawResult = await Promise.resolve(standard.validate(value));
    if (typeof rawResult === "object" && rawResult !== null && "issues" in rawResult) {
      const issues: unknown = Reflect.get(rawResult, "issues");
      if (Array.isArray(issues) && issues.length > 0) {
        const first: unknown = issues[0];
        if (typeof first === "object" && first !== null) {
          const message: unknown = Reflect.get(first, "message");
          if (typeof message === "string" && message.length > 0) {
            return message;
          }
        }
        return "Invalid value";
      }
    }
  }

  if (validate !== undefined) {
    const result = await Promise.resolve(validate(value));
    if (typeof result === "string" && result.length > 0) {
      return result;
    }
  }

  return undefined;
}
