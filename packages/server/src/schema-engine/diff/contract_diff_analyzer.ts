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
      if (prevContract.method !== nextContract.method) {
        breaking.push({
          severity: "breaking",
          path: name,
          code: "method_changed",
          message: `Contract "${name}" changed HTTP method from "${prevContract.method ?? "default"}" to "${nextContract.method ?? "default"}".`,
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
      if (direction === "input" && previous.kind === "integer" && next.kind === "number") {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "type_widened",
          message: `Input type widened at "${path}" from "integer" to "number".`,
        });
      } else if (direction === "output" && previous.kind === "number" && next.kind === "integer") {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "output_type_narrowed",
          message: `Output type narrowed at "${path}" from "number" to "integer".`,
        });
      } else {
        breaking.push({
          severity: "breaking",
          path,
          code: "type_changed",
          message: `Type changed at "${path}" from "${previous.kind}" to "${next.kind}".`,
        });
        return;
      }
    }

    if (direction === "input") {
      if (previous.optional && !next.optional) {
        breaking.push({
          severity: "breaking",
          path,
          code: "field_made_required",
          message: `Input field at "${path}" changed from optional to required.`,
        });
      } else if (!previous.optional && next.optional) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "field_made_optional",
          message: `Input field at "${path}" changed from required to optional.`,
        });
      }
    } else if (!previous.optional && next.optional) {
      breaking.push({
        severity: "breaking",
        path,
        code: "output_made_optional",
        message: `Output field at "${path}" changed from required to optional.`,
      });
    } else if (previous.optional && !next.optional) {
      nonBreaking.push({
        severity: "non-breaking",
        path,
        code: "output_made_required",
        message: `Output field at "${path}" changed from optional to required.`,
      });
    }

    if (direction === "input") {
      if (previous.nullable && !next.nullable) {
        breaking.push({
          severity: "breaking",
          path,
          code: "nullability_narrowed",
          message: `Input field at "${path}" no longer accepts null.`,
        });
      } else if (!previous.nullable && next.nullable) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "nullability_widened",
          message: `Input field at "${path}" now accepts null.`,
        });
      }
    } else if (!previous.nullable && next.nullable) {
      breaking.push({
        severity: "breaking",
        path,
        code: "output_made_nullable",
        message: `Output field at "${path}" became nullable.`,
      });
    } else if (previous.nullable && !next.nullable) {
      nonBreaking.push({
        severity: "non-breaking",
        path,
        code: "output_made_non_nullable",
        message: `Output field at "${path}" is no longer nullable.`,
      });
    }

    ContractDiffAnalyzer.#compareBounds(previous, next, path, direction, breaking, nonBreaking);
    ContractDiffAnalyzer.#compareStringConstraints(
      previous,
      next,
      path,
      direction,
      breaking,
      nonBreaking,
    );

    if (previous.kind === "literal") {
      if (
        previous.literalValue !== next.literalValue &&
        !Object.is(previous.literalValue, next.literalValue)
      ) {
        breaking.push({
          severity: "breaking",
          path,
          code: "literal_changed",
          message: `Literal value changed at "${path}" from "${String(previous.literalValue)}" to "${String(next.literalValue)}".`,
        });
      }
    }

    if (previous.kind === "enum") {
      const prevVals = new Set(previous.enumValues ?? []);
      const nextVals = new Set(next.enumValues ?? []);
      for (const val of prevVals) {
        if (!nextVals.has(val)) {
          if (direction === "output") {
            nonBreaking.push({
              severity: "non-breaking",
              path,
              code: "output_enum_value_removed",
              message: `Output enum value "${val}" removed at "${path}".`,
            });
          } else {
            breaking.push({
              severity: "breaking",
              path,
              code: "enum_value_removed",
              message: `Enum value "${val}" removed at "${path}".`,
            });
          }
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
      const prevPassthrough = previous.passthrough === true;
      const nextPassthrough = next.passthrough === true;
      if (prevPassthrough !== nextPassthrough) {
        if (direction === "input") {
          if (prevPassthrough) {
            breaking.push({
              severity: "breaking",
              path,
              code: "passthrough_disabled",
              message: `Input object at "${path}" disabled passthrough of unknown keys.`,
            });
          } else {
            nonBreaking.push({
              severity: "non-breaking",
              path,
              code: "passthrough_enabled",
              message: `Input object at "${path}" enabled passthrough of unknown keys.`,
            });
          }
        } else if (nextPassthrough) {
          breaking.push({
            severity: "breaking",
            path,
            code: "output_passthrough_enabled",
            message: `Output object at "${path}" enabled passthrough of unknown keys.`,
          });
        } else {
          nonBreaking.push({
            severity: "non-breaking",
            path,
            code: "output_passthrough_disabled",
            message: `Output object at "${path}" disabled passthrough of unknown keys.`,
          });
        }
      }

      const prevProps = previous.properties ?? {};
      const nextProps = next.properties ?? {};
      for (const [key, prevProp] of Object.entries(prevProps)) {
        const nextProp = Object.hasOwn(nextProps, key) ? nextProps[key] : undefined;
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
        if (!Object.hasOwn(prevProps, key)) {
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

    if (previous.kind === "record") {
      if (previous.valueSchema !== undefined && next.valueSchema !== undefined) {
        ContractDiffAnalyzer.#compareNodes(
          previous.valueSchema,
          next.valueSchema,
          `${path}[*]`,
          direction,
          breaking,
          nonBreaking,
        );
      } else if (previous.valueSchema !== next.valueSchema) {
        breaking.push({
          severity: "breaking",
          path: `${path}[*]`,
          code: "record_value_schema_changed",
          message: `Record value schema changed at "${path}".`,
        });
      }
    }

    if (previous.kind === "union") {
      ContractDiffAnalyzer.#compareUnions(
        previous.variants ?? [],
        next.variants ?? [],
        path,
        direction,
        breaking,
        nonBreaking,
      );
    }
  }

  static #compareBounds(
    previous: SchemaIrNode,
    next: SchemaIrNode,
    path: string,
    direction: "input" | "output",
    breaking: SchemaDiffIssue[],
    nonBreaking: SchemaDiffIssue[],
  ): void {
    if (direction === "input") {
      if (next.min !== undefined && (previous.min === undefined || next.min > previous.min)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "min_narrowed",
          message: `Minimum bound tightened at "${path}".`,
        });
      } else if (
        previous.min !== undefined &&
        (next.min === undefined || next.min < previous.min)
      ) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "min_widened",
          message: `Minimum bound relaxed at "${path}".`,
        });
      }

      if (next.max !== undefined && (previous.max === undefined || next.max < previous.max)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "max_narrowed",
          message: `Maximum bound tightened at "${path}".`,
        });
      } else if (
        previous.max !== undefined &&
        (next.max === undefined || next.max > previous.max)
      ) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "max_widened",
          message: `Maximum bound relaxed at "${path}".`,
        });
      }
    } else {
      if (previous.min !== undefined && (next.min === undefined || next.min < previous.min)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "output_min_widened",
          message: `Output minimum bound widened at "${path}".`,
        });
      } else if (
        next.min !== undefined &&
        (previous.min === undefined || next.min > previous.min)
      ) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "output_min_narrowed",
          message: `Output minimum bound tightened at "${path}".`,
        });
      }

      if (previous.max !== undefined && (next.max === undefined || next.max > previous.max)) {
        breaking.push({
          severity: "breaking",
          path,
          code: "output_max_widened",
          message: `Output maximum bound widened at "${path}".`,
        });
      } else if (
        next.max !== undefined &&
        (previous.max === undefined || next.max < previous.max)
      ) {
        nonBreaking.push({
          severity: "non-breaking",
          path,
          code: "output_max_narrowed",
          message: `Output maximum bound tightened at "${path}".`,
        });
      }
    }
  }

  static #compareStringConstraints(
    previous: SchemaIrNode,
    next: SchemaIrNode,
    path: string,
    direction: "input" | "output",
    breaking: SchemaDiffIssue[],
    nonBreaking: SchemaDiffIssue[],
  ): void {
    if (previous.format !== next.format) {
      if (previous.format !== undefined && next.format === undefined) {
        if (direction === "input") {
          nonBreaking.push({
            severity: "non-breaking",
            path,
            code: "format_removed",
            message: `Input format constraint "${previous.format}" removed at "${path}".`,
          });
        } else {
          breaking.push({
            severity: "breaking",
            path,
            code: "output_format_removed",
            message: `Output format guarantee "${previous.format}" removed at "${path}".`,
          });
        }
      } else if (previous.format === undefined && next.format !== undefined) {
        if (direction === "input") {
          breaking.push({
            severity: "breaking",
            path,
            code: "format_added",
            message: `Input format constraint "${next.format}" added at "${path}".`,
          });
        } else {
          nonBreaking.push({
            severity: "non-breaking",
            path,
            code: "output_format_added",
            message: `Output format guarantee "${next.format}" added at "${path}".`,
          });
        }
      } else {
        breaking.push({
          severity: "breaking",
          path,
          code: "format_changed",
          message: `Format changed at "${path}" from "${previous.format ?? "none"}" to "${next.format ?? "none"}".`,
        });
      }
    }

    const prevFlags = previous.patternFlags ?? "";
    const nextFlags = next.patternFlags ?? "";
    const patternChanged =
      previous.pattern !== next.pattern ||
      (previous.pattern !== undefined && prevFlags !== nextFlags);

    if (patternChanged) {
      if (previous.pattern !== undefined && next.pattern === undefined) {
        if (direction === "input") {
          nonBreaking.push({
            severity: "non-breaking",
            path,
            code: "pattern_removed",
            message: `Input pattern constraint removed at "${path}".`,
          });
        } else {
          breaking.push({
            severity: "breaking",
            path,
            code: "output_pattern_removed",
            message: `Output pattern guarantee removed at "${path}".`,
          });
        }
      } else if (previous.pattern === undefined && next.pattern !== undefined) {
        if (direction === "input") {
          breaking.push({
            severity: "breaking",
            path,
            code: "pattern_added",
            message: `Input pattern constraint added at "${path}".`,
          });
        } else {
          nonBreaking.push({
            severity: "non-breaking",
            path,
            code: "output_pattern_added",
            message: `Output pattern guarantee added at "${path}".`,
          });
        }
      } else {
        breaking.push({
          severity: "breaking",
          path,
          code: "pattern_changed",
          message: `Pattern changed at "${path}".`,
        });
      }
    }
  }

  static #compareUnions(
    prevVariants: readonly SchemaIrNode[],
    nextVariants: readonly SchemaIrNode[],
    path: string,
    direction: "input" | "output",
    breaking: SchemaDiffIssue[],
    nonBreaking: SchemaDiffIssue[],
  ): void {
    if (direction === "input") {
      const matchedNext = new Set<number>();
      for (const [prevIdx, prevVariant] of prevVariants.entries()) {
        let bestNextIdx = -1;
        let bestNonBreaking: SchemaDiffIssue[] | null = null;
        for (const [nextIdx, nextVariant] of nextVariants.entries()) {
          const probeBreaking: SchemaDiffIssue[] = [];
          const probeNonBreaking: SchemaDiffIssue[] = [];
          ContractDiffAnalyzer.#compareNodes(
            prevVariant,
            nextVariant,
            `${path}|${prevIdx}`,
            "input",
            probeBreaking,
            probeNonBreaking,
          );
          if (probeBreaking.length === 0) {
            if (probeNonBreaking.length === 0 && !matchedNext.has(nextIdx)) {
              bestNextIdx = nextIdx;
              bestNonBreaking = [];
              break;
            }
            if (
              bestNextIdx === -1 ||
              (bestNonBreaking !== null && probeNonBreaking.length < bestNonBreaking.length)
            ) {
              bestNextIdx = nextIdx;
              bestNonBreaking = probeNonBreaking;
            }
          }
        }
        if (bestNextIdx === -1) {
          breaking.push({
            severity: "breaking",
            path: `${path}|${prevIdx}`,
            code: "union_variant_removed",
            message: `Input union variant at "${path}|${prevIdx}" is no longer accepted.`,
          });
        } else {
          matchedNext.add(bestNextIdx);
          if (bestNonBreaking !== null && bestNonBreaking.length > 0) {
            nonBreaking.push(...bestNonBreaking);
          }
        }
      }
      for (let nextIdx = 0; nextIdx < nextVariants.length; nextIdx += 1) {
        if (!matchedNext.has(nextIdx)) {
          nonBreaking.push({
            severity: "non-breaking",
            path: `${path}|${nextIdx}`,
            code: "union_variant_added",
            message: `Input union variant added at "${path}|${nextIdx}".`,
          });
        }
      }
    } else {
      const matchedPrev = new Set<number>();
      for (const [nextIdx, nextVariant] of nextVariants.entries()) {
        let bestPrevIdx = -1;
        let bestNonBreaking: SchemaDiffIssue[] | null = null;
        for (const [prevIdx, prevVariant] of prevVariants.entries()) {
          const probeBreaking: SchemaDiffIssue[] = [];
          const probeNonBreaking: SchemaDiffIssue[] = [];
          ContractDiffAnalyzer.#compareNodes(
            prevVariant,
            nextVariant,
            `${path}|${nextIdx}`,
            "output",
            probeBreaking,
            probeNonBreaking,
          );
          if (probeBreaking.length === 0) {
            if (probeNonBreaking.length === 0 && !matchedPrev.has(prevIdx)) {
              bestPrevIdx = prevIdx;
              bestNonBreaking = [];
              break;
            }
            if (
              bestPrevIdx === -1 ||
              (bestNonBreaking !== null && probeNonBreaking.length < bestNonBreaking.length)
            ) {
              bestPrevIdx = prevIdx;
              bestNonBreaking = probeNonBreaking;
            }
          }
        }
        if (bestPrevIdx === -1) {
          breaking.push({
            severity: "breaking",
            path: `${path}|${nextIdx}`,
            code: "output_union_variant_added",
            message: `Output union variant added at "${path}|${nextIdx}".`,
          });
        } else {
          matchedPrev.add(bestPrevIdx);
          if (bestNonBreaking !== null && bestNonBreaking.length > 0) {
            nonBreaking.push(...bestNonBreaking);
          }
        }
      }
      for (let prevIdx = 0; prevIdx < prevVariants.length; prevIdx += 1) {
        if (!matchedPrev.has(prevIdx)) {
          nonBreaking.push({
            severity: "non-breaking",
            path: `${path}|${prevIdx}`,
            code: "output_union_variant_removed",
            message: `Output union variant removed at "${path}|${prevIdx}".`,
          });
        }
      }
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
