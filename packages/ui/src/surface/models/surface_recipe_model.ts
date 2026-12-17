import { BaseModel } from "@voloux/ui/core";

import type { SurfaceRecipe } from "../types/surface_recipe.js";

export class SurfaceRecipeModel extends BaseModel<SurfaceRecipe> {
  getRecipe(): SurfaceRecipe {
    return this.getState();
  }

  setRecipe(next: SurfaceRecipe): void {
    this.setState(next);
  }
}
