import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActiveFilter } from "./active_filter.js";
import type { FilterFacet } from "./filter_facet.js";
import type { SavedFilterView } from "./saved_filter_view.js";

export interface FilterBarProps {
  readonly facets: readonly FilterFacet[];
  readonly activeFilters: readonly ActiveFilter[];
  readonly onChange: (nextFilters: readonly ActiveFilter[]) => void;
  readonly searchQuery?: string | undefined;
  readonly onSearchChange?: ((query: string) => void) | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly savedViews?: readonly SavedFilterView[] | undefined;
  readonly activeViewId?: string | undefined;
  readonly onSelectView?: ((view: SavedFilterView) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
