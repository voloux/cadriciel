import type { ComponentProps } from "react";

import type { FilterBar } from "@voloux/ui";

export type OperationsSavedViews = NonNullable<ComponentProps<typeof FilterBar>["savedViews"]>;
