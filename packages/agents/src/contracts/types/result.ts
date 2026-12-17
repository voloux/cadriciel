import type { Err } from "./err.js";
import type { Ok } from "./ok.js";

export type Result<TValue, TError> = Ok<TValue> | Err<TError>;
