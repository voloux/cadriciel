import type { DOMAIN_BRAND } from "../constants/domain_brand.js";

export type Brand<TValue, TTag extends string> = TValue & { readonly [DOMAIN_BRAND]: TTag };
