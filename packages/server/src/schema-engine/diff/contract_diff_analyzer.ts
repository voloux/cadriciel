import type { ContractIrEntry } from "../types/contract_ir_entry.js";
import type { SchemaDiffIssue } from "../types/schema_diff_issue.js";
import type { SchemaDiffReport } from "../types/schema_diff_report.js";
import type { SchemaIrNode } from "../types/schema_ir_node.js";

export class ContractDiffAnalyzer {
  static diffSchemas(
    previous: SchemaIrNode,
    next: SchemaIrNode,
    direction: "input" | "output" = "input",
  ): SchemaDiffReport {
    const breaking: SchemaDiffIssue[] = [];
    const nonBreaking: SchemaDiffIssue[] = [];
    ContractDiffAnalyzer.#compareNodes(previous, next, "$", direction, breaking, nonBreaking);
    return ContractDiffAnalyzer.#summarize(breaking, nonBreaking);
  }

  static diffContracts(
    previous: readonly ContractIrEntry[],
    next: readonly ContractIrEntry[],
  ): SchemaDiffReport {
    const breaking: SchemaDiffIssue[] = [];
    const nonBreaking: SchemaDiffIssue[] = [];
    const prevMap = new Map(previous.map((item) => [item.name, item]));
    const nextMap = new Map(next.map((item) => [item.name, item]));

    for (const [name, prevContract] of prevMap) {
      const nextContract = nextMap.get(name);
      if (nextContract === undefined) {
        breaking.push({
          severity: "breaking",
          path: name,
          code: "operation_removed",
          message: `Contract operation "${name}" was removed.`,
        });
        continue;
      }
      if (
        prevContract.protocol !== nextContract.protocol ||
        prevContract.path !== nextContract.path
      ) {
        breaking.push({
          severity: "breaking",
          path: name,
          code: "route_changed",
          message: `Contract "${name}" changed protocol or path.`,
        });
      }
      ContractDiffAnalyzer.#compareNodes(
        prevContract.input,
        nextContract.input,
        `${name}.input`,
        "input",
        breaking,
        nonBreaking,
      );
      ContractDiffAnalyzer.#compareNodes(
        prevContract.output,
        nextContract.output,
        `${name}.output`,
        "output",
        breaking,
        nonBreaking,
      );
      const prevErrors = new Set(prevContract.errors);
      const nextErrors = new Set(nextContract.errors);
      for (const nextErr of nextErrors) {
        if (!prevErrors.has(nextErr)) {
          breaking.push({
            severity: "breaking",
            path: `${name}.errors`,
            code: "error_union_widened",
            message: `New domain error "${nextErr}" added to "${name}" without major version bump.`,
          });
        }
      }
      for (const prevErr of prevErrors) {
        if (!nextErrors.has(prevErr)) {
          nonBreaking.push({
            severity: "non-breaking",
            path: `${name}.errors`,
            code: "error_removed",
            message: `Domain error "${prevErr}" removed from "${name}".`,
          });
        }
      }
    }

    for (const name of nextMap.keys()) {
      if (!prevMap.has(name)) {
        nonBreaking.push({
          severity: "non-breaking",
          path: name,
          code: "operation_added",
          message: `Contract operation "${name}" was added.`,
        });
      }
    }

    return ContractDiffAnalyzer.#summarize(breaking, nonBreaking);
  }

  static #compareNodes(
    previous: SchemaIrNode,
    next: SchemaIrNode,
    path: string,
    direction: "input" | "output",
    breaking: SchemaDiffIssue[],
    nonBreaking: SchemaDiffIssue[],
  ): void {
    if (previous.kind !== next.kind) {
      breaking.push({
        severity: "breaking",
        path,
        code: "type_changed",
        message: `Type changed at "${path}" from "${previous.kind}" to "${next.kind}".`,
      });
      return;
    }

    if (direction === "input" && previous.optional && !next.optional) {
      breaking.push({
        severity: "breaking",
        path,
        code: "field_made_required",
        message: `Input field at "${path}" changed from optional to required.`,
      });
    } else if (direction === "output" && !previous.optional && next.optional) {
      breaking.push({
        severity: "breaking",
        path,
        code: "output_made_optional",
        message: `Output field at "${path}" changed from required to optional.`,
      });
    }

    if (previous.nullable && !next.nullable && direction === "input") {
      breaking.push({
        severity: "breaking",
        path,
        code: "nullability_narrowed",
        message: `Input field at "${path}" no longer accepts null.`,
      });
    } else if (!previous.nullable && next.nullable && direction === "output") {
      breaking.push({
        severity: "breaking",
        path,
        code: "output_made_nullable",
        message: `Output field at "${path}" became nullable.`,
      });
    }

    if (direction === "input") {
      if (next.min !== undefined && (previous.min === undefined || next.min > previous.min)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "min_narrowed",
          message: `Minimum bound tightened at "${path}".`,
        });
      }
      if (next.max !== undefined && (previous.max === undefined || next.max < previous.max)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "max_narrowed",
          message: `Maximum bound tightened at "${path}".`,
        });
      }
    }

    if (previous.kind === "enum") {
      const prevVals = new Set(previous.enumValues ?? []);
      const nextVals = new Set(next.enumValues ?? []);
      for (const val of prevVals) {
        if (!nextVals.has(val)) {
          breaking.push({
            severity: "breaking",
            path,
            code: "enum_value_removed",
            message: `Enum value "${val}" removed at "${path}".`,
          });
        }
      }
      for (const val of nextVals) {
        if (!prevVals.has(val)) {
          if (direction === "output") {
            breaking.push({
              severity: "breaking",
              path,
              code: "output_enum_value_added",
              message: `Output enum value "${val}" added at "${path}".`,
            });
          } else {
            nonBreaking.push({
              severity: "non-breaking",
              path,
              code: "enum_value_added",
              message: `Input enum value "${val}" added at "${path}".`,
            });
          }
        }
      }
    }

    if (previous.kind === "object") {
      const prevProps = previous.properties ?? {};
      const nextProps = next.properties ?? {};
      for (const [key, prevProp] of Object.entries(prevProps)) {
        const nextProp = nextProps[key];
        const fieldPath = `${path}.${key}`;
        if (nextProp === undefined) {
          breaking.push({
            severity: "breaking",
            path: fieldPath,
            code: "field_removed",
            message: `Field "${fieldPath}" was removed.`,
          });
        } else {
          ContractDiffAnalyzer.#compareNodes(
            prevProp,
            nextProp,
            fieldPath,
            direction,
            breaking,
            nonBreaking,
          );
        }
      }
      for (const [key, nextProp] of Object.entries(nextProps)) {
        if (prevProps[key] === undefined) {
          const fieldPath = `${path}.${key}`;
          if (direction === "input" && !nextProp.optional) {
            breaking.push({
              severity: "breaking",
              path: fieldPath,
              code: "required_field_added",
              message: `Required input field "${fieldPath}" was added.`,
            });
          } else {
            nonBreaking.push({
              severity: "non-breaking",
              path: fieldPath,
              code: "field_added",
              message: `Optional/output field "${fieldPath}" was added.`,
            });
          }
        }
      }
    }

    if (previous.kind === "array" && previous.element !== undefined && next.element !== undefined) {
      ContractDiffAnalyzer.#compareNodes(
        previous.element,
        next.element,
        `${path}[]`,
        direction,
        breaking,
        nonBreaking,
      );
    }
  }

  static #summarize(
    breaking: readonly SchemaDiffIssue[],
    nonBreaking: readonly SchemaDiffIssue[],
  ): SchemaDiffReport {
    const compatible = breaking.length === 0;
    let recommendedBump: "major" | "minor" | "patch" | "none" = "none";
    if (!compatible) {
      recommendedBump = "major";
    } else if (nonBreaking.length > 0) {
      recommendedBump = "minor";
    }
    return { compatible, recommendedBump, breaking, nonBreaking };
  }
}
