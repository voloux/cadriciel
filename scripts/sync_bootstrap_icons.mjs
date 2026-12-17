/* oxlint-disable import/no-nodejs-modules, no-console */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** @typedef {string | [string, "evenodd" | "nonzero"] | [string, "evenodd" | "nonzero", number]} PathEntry */

class BootstrapIconSyncController {
  static bootstrapIconsVersion = "1.13.2";
  static expectedIconCount = 2078;
  static specialShapeConversions = new Map([
    [
      "align-bottom",
      { tag: "rect", d: "M7 1h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1" },
    ],
    [
      "align-top",
      { tag: "rect", d: "M7 3h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1" },
    ],
    ["circle-fill", { tag: "circle", d: "M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0" }],
    ["dice-1", { tag: "circle", d: "M9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0" }],
  ]);

  #resolveIconPrimitiveDir() {
    const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
    return join(repoRoot, "packages", "ui", "src", "primitives", "components", "icon");
  }

  #resolveTarballUrl() {
    return `https://registry.npmjs.org/bootstrap-icons/-/bootstrap-icons-${BootstrapIconSyncController.bootstrapIconsVersion}.tgz`;
  }

  /**
   * @param {string} attrString
   *
   * @returns {Map<string, string>}
   */
  #parseAttributes(attrString) {
    /** @type {Map<string, string>} */
    const attrs = new Map();
    const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
    let match = attrRegex.exec(attrString);
    while (match !== null) {
      const key = match.at(1);
      const value = match.at(2);
      if (key !== undefined && value !== undefined) {
        attrs.set(key, value);
      }
      match = attrRegex.exec(attrString);
    }
    return attrs;
  }

  /**
   * @param {string} iconName
   * @param {string} svgContent
   *
   * @returns {PathEntry[]}
   */
  #parseSvgPaths(iconName, svgContent) {
    const svgOpenEnd = svgContent.indexOf(">");
    const svgCloseStart = svgContent.lastIndexOf("</svg>");
    if (svgOpenEnd === -1 || svgCloseStart === -1) {
      throw new Error(`Malformed SVG wrapper in "${iconName}.svg"`);
    }

    const inner = svgContent.slice(svgOpenEnd + 1, svgCloseStart).trim();
    const elementRegex =
      /<([a-zA-Z][\w:-]*)([^>]*?)\/>|<([a-zA-Z][\w:-]*)([^>]*)>([\s\S]*?)<\/\3>/g;

    /** @type {PathEntry[]} */
    const entries = [];
    let matchedLength = 0;
    let match = elementRegex.exec(inner);

    while (match !== null) {
      const tag = match.at(1) ?? match.at(3) ?? "";
      const attrString = match.at(2) ?? match.at(4) ?? "";
      matchedLength += match[0].length;

      if (tag === "path") {
        const attrs = this.#parseAttributes(attrString);
        const d = attrs.get("d");
        if (typeof d !== "string" || d.length === 0) {
          throw new Error(`Missing "d" attribute on <path> in "${iconName}.svg"`);
        }

        const fillRule = attrs.get("fill-rule");
        if (fillRule !== undefined && fillRule !== "evenodd" && fillRule !== "nonzero") {
          throw new Error(`Unsupported fill-rule "${fillRule}" in "${iconName}.svg"`);
        }

        const fillOpacityRaw = attrs.get("fill-opacity");
        const fillOpacity = fillOpacityRaw !== undefined ? Number(fillOpacityRaw) : undefined;
        if (fillOpacity !== undefined && Number.isNaN(fillOpacity)) {
          throw new Error(`Invalid fill-opacity "${fillOpacityRaw ?? ""}" in "${iconName}.svg"`);
        }

        if (fillOpacity !== undefined && fillOpacity !== 1) {
          entries.push([d, fillRule ?? "nonzero", fillOpacity]);
        } else if (fillRule === "evenodd") {
          entries.push([d, "evenodd"]);
        } else {
          entries.push(d);
        }
      } else {
        const conversion = BootstrapIconSyncController.specialShapeConversions.get(iconName);
        if (conversion?.tag === tag) {
          entries.push(conversion.d);
        } else {
          throw new Error(`Unparsed SVG element <${tag}> in "${iconName}.svg"`);
        }
      }

      match = elementRegex.exec(inner);
    }

    const strippedInner = inner.replaceAll(/\s+/g, "");
    const matchedNoWhitespace = inner.replaceAll(elementRegex, "").replaceAll(/\s+/g, "");

    if (matchedLength === 0 || matchedNoWhitespace.length > 0 || strippedInner.length === 0) {
      throw new Error(
        `Unexpected leftover SVG content in "${iconName}.svg": ${matchedNoWhitespace}`,
      );
    }

    if (entries.length === 0) {
      throw new Error(`No paths extracted from "${iconName}.svg"`);
    }

    return entries;
  }

  /**
   * @param {string} name
   *
   * @returns {string}
   */
  #formatKey(name) {
    return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
  }

  /**
   * @param {PathEntry} entry
   *
   * @returns {string}
   */
  #formatEntry(entry) {
    if (typeof entry === "string") {
      return JSON.stringify(entry);
    }
    return `[${entry.map((item) => JSON.stringify(item)).join(", ")}]`;
  }

  async run() {
    const version = BootstrapIconSyncController.bootstrapIconsVersion;
    const iconPrimitiveDir = this.#resolveIconPrimitiveDir();
    const tarballUrl = this.#resolveTarballUrl();
    const workDir = mkdtempSync(join(tmpdir(), "voloux-bootstrap-icons-"));
    const tarballPath = join(workDir, `bootstrap-icons-${version}.tgz`);

    try {
      console.log(`Downloading ${tarballUrl}...`);
      const response = await fetch(tarballUrl);
      if (!response.ok) {
        throw new Error(`Failed to download tarball: HTTP ${String(response.status)}`);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      writeFileSync(tarballPath, bytes);

      execFileSync("tar", ["-xzf", tarballPath, "-C", workDir]);

      const iconsDir = join(workDir, "package", "icons");
      const svgFiles = readdirSync(iconsDir)
        .filter((file) => file.endsWith(".svg"))
        .toSorted((a, b) => a.localeCompare(b));

      if (svgFiles.length !== BootstrapIconSyncController.expectedIconCount) {
        throw new Error(
          `Expected ${String(BootstrapIconSyncController.expectedIconCount)} SVG icons, found ${String(svgFiles.length)}`,
        );
      }

      /** @type {string[]} */
      const iconNames = [];
      /** @type {Map<string, PathEntry[]>} */
      const iconPaths = new Map();

      for (const file of svgFiles) {
        const iconName = file.slice(0, -4);
        const svgContent = readFileSync(join(iconsDir, file), "utf8");
        const entries = this.#parseSvgPaths(iconName, svgContent);
        iconNames.push(iconName);
        iconPaths.set(iconName, entries);
      }

      const generatedHeader = `// Generated by scripts/sync_bootstrap_icons.mjs from bootstrap-icons@${version}\n`;

      const nameTypeContent = [
        generatedHeader,
        "export type BootstrapIconName =",
        ...iconNames.map((name, index) =>
          index === iconNames.length - 1
            ? `  | ${JSON.stringify(name)};`
            : `  | ${JSON.stringify(name)}`,
        ),
        "",
      ].join("\n");

      const namesArrayContent = [
        generatedHeader,
        'import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";',
        "",
        "export const bootstrapIconNames: readonly BootstrapIconName[] = [",
        ...iconNames.map((name) => `  ${JSON.stringify(name)},`),
        "];",
        "",
      ].join("\n");

      const pathsMapLines = [
        generatedHeader,
        'import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";',
        'import type { BootstrapIconPathEntry } from "../types/bootstrap_icon_path_entry.js";',
        "",
        "export const bootstrapIconPaths: Readonly<",
        "  Record<BootstrapIconName, readonly BootstrapIconPathEntry[]>",
        "> = {",
      ];

      for (const name of iconNames) {
        const entries = iconPaths.get(name) ?? [];
        const formattedEntries = entries.map((entry) => this.#formatEntry(entry)).join(", ");
        pathsMapLines.push(`  ${this.#formatKey(name)}: [${formattedEntries}],`);
      }

      pathsMapLines.push("};", "");

      writeFileSync(
        join(iconPrimitiveDir, "types", "bootstrap_icon_name.ts"),
        nameTypeContent,
        "utf8",
      );
      writeFileSync(
        join(iconPrimitiveDir, "constants", "bootstrap_icon_names.ts"),
        namesArrayContent,
        "utf8",
      );
      writeFileSync(
        join(iconPrimitiveDir, "constants", "bootstrap_icon_paths.ts"),
        pathsMapLines.join("\n"),
        "utf8",
      );

      console.log(
        `Synced ${String(iconNames.length)} Bootstrap Icons (v${version}) into packages/ui/src/primitives/components/icon.`,
      );
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
}

await new BootstrapIconSyncController().run();
