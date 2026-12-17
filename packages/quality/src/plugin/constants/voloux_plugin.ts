import { FileMatchesExportRuleController } from "../controllers/file_matches_export_rule_controller.js";
import { FileNamingRuleController } from "../controllers/file_naming_rule_controller.js";
import { FolderRoleCohesionRuleController } from "../controllers/folder_role_cohesion_rule_controller.js";
import { MvcArchitectureRuleController } from "../controllers/mvc_architecture_rule_controller.js";
import { NamingConventionRuleController } from "../controllers/naming_convention_rule_controller.js";
import { NoEnumRuleController } from "../controllers/no_enum_rule_controller.js";
import { SingleDeclarationRuleController } from "../controllers/single_declaration_rule_controller.js";

import type { VolouxPlugin } from "../types/voloux_plugin.js";

export const volouxPlugin: VolouxPlugin = {
  meta: { name: "voloux", version: "0.1.0" },
  rules: {
    "no-enum": new NoEnumRuleController().toRuleDefinition(),
    "naming-convention": new NamingConventionRuleController().toRuleDefinition(),
    "single-declaration-per-file": new SingleDeclarationRuleController().toRuleDefinition(),
    "file-naming": new FileNamingRuleController().toRuleDefinition(),
    "file-matches-export": new FileMatchesExportRuleController().toRuleDefinition(),
    "folder-role-cohesion": new FolderRoleCohesionRuleController().toRuleDefinition(),
    "mvc-architecture": new MvcArchitectureRuleController().toRuleDefinition(),
  },
};
