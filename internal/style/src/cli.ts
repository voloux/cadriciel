import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { delimiter, dirname, resolve } from "node:path";
import { argv, env, execPath, exit } from "node:process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const localBinDir = resolve(packageRoot, "node_modules", ".bin");

interface ParsedCheckArgs {
  readonly ok: true;
  readonly typeCheck: boolean;
  readonly targets: readonly string[];
}

interface ParseError {
  readonly ok: false;
  readonly message: string;
}

function buildToolEnv(): NodeJS.ProcessEnv {
  const existingPath = env.PATH;
  const nextPath =
    existingPath !== undefined && existingPath.length > 0
      ? `${localBinDir}${delimiter}${existingPath}`
      : localBinDir;

  return { ...env, PATH: nextPath };
}

function resolveToolBinary(packageName: "oxlint" | "oxfmt"): string {
  const pkgJsonPath = require.resolve(`${packageName}/package.json`);
  return resolve(dirname(pkgJsonPath), "bin", packageName);
}

function runTool(packageName: "oxlint" | "oxfmt", args: readonly string[]): number {
  const binaryPath = resolveToolBinary(packageName);
  const result = spawnSync(execPath, [binaryPath, ...args], {
    stdio: "inherit",
    env: buildToolEnv(),
  });

  if (result.error !== undefined) {
    console.error(`Failed to execute ${packageName}: ${result.error.message}`);
    return 1;
  }

  if (result.signal !== null) {
    console.error(`Process ${packageName} terminated by signal ${result.signal}`);
    return 1;
  }

  return result.status ?? 1;
}

function parseCombinedArgs(
  command: "check" | "fix",
  args: readonly string[],
): ParsedCheckArgs | ParseError {
  let typeCheck = false;
  const targets: string[] = [];

  for (const arg of args) {
    if (command === "check" && arg === "--type-check") {
      typeCheck = true;
      continue;
    }

    if (arg.startsWith("-")) {
      return {
        ok: false,
        message: `Unsupported option "${arg}" for \`voloux-style ${command}\`. Pass tool-specific flags via \`voloux-style lint <args>\` or \`voloux-style format <args>\`.`,
      };
    }

    targets.push(arg);
  }

  return { ok: true, typeCheck, targets: targets.length > 0 ? targets : ["."] };
}

function printUsage(): void {
  console.log(`Usage: voloux-style <command> [args...]

Commands:
  check [--type-check] [paths...]   Run oxfmt --check and oxlint (fails if either reports issues)
  fix [paths...]                    Run oxlint --fix followed by oxfmt --write
  lint [args...]                    Forward arguments directly to oxlint
  format [args...]                  Forward arguments directly to oxfmt
  --help, -h                        Show this help message`);
}

function runCli(rawArgs: readonly string[]): number {
  const [command, ...rest] = rawArgs;

  if (command === undefined || command === "--help" || command === "-h") {
    printUsage();
    return 0;
  }

  switch (command) {
    case "check": {
      const parsed = parseCombinedArgs("check", rest);
      if (!parsed.ok) {
        console.error(parsed.message);
        return 1;
      }

      const formatStatus = runTool("oxfmt", ["--check", ...parsed.targets]);
      const lintArgs = parsed.typeCheck ? ["--type-check", ...parsed.targets] : parsed.targets;
      const lintStatus = runTool("oxlint", lintArgs);
      return formatStatus !== 0 || lintStatus !== 0 ? 1 : 0;
    }
    case "fix": {
      const parsed = parseCombinedArgs("fix", rest);
      if (!parsed.ok) {
        console.error(parsed.message);
        return 1;
      }

      const lintStatus = runTool("oxlint", ["--fix", ...parsed.targets]);
      const formatStatus = runTool("oxfmt", ["--write", ...parsed.targets]);
      return lintStatus !== 0 || formatStatus !== 0 ? 1 : 0;
    }
    case "lint": {
      return runTool("oxlint", rest);
    }
    case "format": {
      return runTool("oxfmt", rest);
    }
    default: {
      console.error(`Unknown command: "${command}"`);
      printUsage();
      return 1;
    }
  }
}

exit(runCli(argv.slice(2)));
