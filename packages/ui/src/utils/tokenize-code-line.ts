import type { CodeSyntaxToken } from "../types/code-syntax-token.js";

type TokenKind = CodeSyntaxToken["kind"];

type NormalizedLanguage =
  | "js"
  | "json"
  | "css"
  | "html"
  | "python"
  | "bash"
  | "sql"
  | "markdown"
  | "plain";

const jsKeywords = new Set([
  "abstract",
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "declare",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "from",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "infer",
  "instanceof",
  "interface",
  "keyof",
  "let",
  "module",
  "namespace",
  "new",
  "null",
  "of",
  "private",
  "protected",
  "public",
  "readonly",
  "return",
  "satisfies",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "type",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "yield",
]);

const jsTypes = new Set([
  "any",
  "Array",
  "bigint",
  "boolean",
  "Map",
  "never",
  "number",
  "object",
  "Omit",
  "Partial",
  "Pick",
  "Promise",
  "ReactElement",
  "ReactNode",
  "Readonly",
  "ReadonlyArray",
  "Record",
  "Required",
  "Set",
  "string",
  "symbol",
  "unknown",
]);

const jsonKeywords = new Set(["true", "false", "null"]);

const cssKeywords = new Set([
  "absolute",
  "auto",
  "block",
  "center",
  "currentColor",
  "dashed",
  "dotted",
  "fixed",
  "flex",
  "grid",
  "hidden",
  "important",
  "inherit",
  "initial",
  "inline",
  "inline-block",
  "inline-flex",
  "none",
  "relative",
  "solid",
  "sticky",
  "transparent",
  "unset",
  "visible",
]);

const pythonKeywords = new Set([
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "case",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "False",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "match",
  "None",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "True",
  "try",
  "while",
  "with",
  "yield",
]);

const pythonTypes = new Set([
  "Any",
  "bool",
  "bytes",
  "Callable",
  "dict",
  "float",
  "int",
  "list",
  "object",
  "Optional",
  "set",
  "str",
  "tuple",
  "Union",
]);

const bashKeywords = new Set([
  "case",
  "cd",
  "do",
  "done",
  "echo",
  "elif",
  "else",
  "esac",
  "exit",
  "export",
  "false",
  "fi",
  "for",
  "function",
  "if",
  "in",
  "local",
  "printf",
  "readonly",
  "return",
  "set",
  "source",
  "then",
  "true",
  "unset",
  "until",
  "while",
]);

const sqlKeywords = new Set([
  "ALL",
  "ALTER",
  "AND",
  "AS",
  "ASC",
  "BETWEEN",
  "BY",
  "CASE",
  "CHECK",
  "CONSTRAINT",
  "CREATE",
  "CROSS",
  "DEFAULT",
  "DELETE",
  "DESC",
  "DISTINCT",
  "DROP",
  "ELSE",
  "END",
  "EXISTS",
  "FALSE",
  "FOREIGN",
  "FROM",
  "FULL",
  "GROUP",
  "HAVING",
  "IN",
  "INDEX",
  "INNER",
  "INSERT",
  "INTO",
  "IS",
  "JOIN",
  "KEY",
  "LEFT",
  "LIKE",
  "LIMIT",
  "NOT",
  "NULL",
  "OFFSET",
  "ON",
  "OR",
  "ORDER",
  "OUTER",
  "PRIMARY",
  "REFERENCES",
  "RETURNING",
  "RIGHT",
  "SELECT",
  "SET",
  "TABLE",
  "THEN",
  "TRUE",
  "UNION",
  "UNIQUE",
  "UPDATE",
  "VALUES",
  "VIEW",
  "WHEN",
  "WHERE",
  "WITH",
]);

const sqlTypes = new Set([
  "BIGINT",
  "BOOL",
  "BOOLEAN",
  "BYTEA",
  "CHAR",
  "DATE",
  "DECIMAL",
  "DOUBLE",
  "FLOAT",
  "INT",
  "INTEGER",
  "JSON",
  "JSONB",
  "NUMERIC",
  "SERIAL",
  "SMALLINT",
  "TEXT",
  "TIME",
  "TIMESTAMP",
  "UUID",
  "VARCHAR",
]);

const punctuationChars = new Set([
  "{",
  "}",
  "(",
  ")",
  "[",
  "]",
  ".",
  ",",
  ";",
  ":",
  "+",
  "-",
  "*",
  "/",
  "%",
  "=",
  "!",
  "<",
  ">",
  "&",
  "|",
  "^",
  "~",
  "?",
]);

function normalizeLanguage(language: string | undefined): NormalizedLanguage {
  if (language === undefined) {
    return "plain";
  }
  const normalized = language.trim().toLowerCase();
  switch (normalized) {
    case "js":
    case "javascript":
    case "jsx":
    case "mjs":
    case "cjs":
    case "ts":
    case "typescript":
    case "tsx":
    case "mts":
    case "cts": {
      return "js";
    }
    case "json":
    case "jsonc": {
      return "json";
    }
    case "css":
    case "scss":
    case "less": {
      return "css";
    }
    case "html":
    case "htm":
    case "xml":
    case "svg": {
      return "html";
    }
    case "py":
    case "python": {
      return "python";
    }
    case "sh":
    case "bash":
    case "zsh":
    case "shell": {
      return "bash";
    }
    case "sql":
    case "postgres":
    case "postgresql":
    case "mysql":
    case "sqlite": {
      return "sql";
    }
    case "md":
    case "markdown":
    case "mdx": {
      return "markdown";
    }
    default: {
      return "plain";
    }
  }
}

function pushToken(tokens: CodeSyntaxToken[], kind: TokenKind, value: string): void {
  if (value.length === 0) {
    return;
  }
  const last = tokens.at(-1);
  if (last?.kind === kind) {
    tokens.pop();
    tokens.push({ kind, value: last.value + value });
    return;
  }
  tokens.push({ kind, value });
}

function isDigit(char: string): boolean {
  return char >= "0" && char <= "9";
}

function isHexDigit(char: string): boolean {
  return isDigit(char) || (char >= "a" && char <= "f") || (char >= "A" && char <= "F");
}

function isIdentStart(char: string): boolean {
  return (
    (char >= "a" && char <= "z") || (char >= "A" && char <= "Z") || char === "_" || char === "$"
  );
}

function isIdentPart(char: string): boolean {
  return isIdentStart(char) || isDigit(char);
}

function isPascalCaseType(word: string): boolean {
  const first = word[0];
  if (first === undefined || first < "A" || first > "Z") {
    return false;
  }
  for (let index = 1; index < word.length; index += 1) {
    const ch = word[index];
    if (ch !== undefined && ch >= "a" && ch <= "z") {
      return true;
    }
  }
  return false;
}

function scanQuotedString(line: string, start: number, quote: string): number {
  let index = start + 1;
  while (index < line.length) {
    const ch = line[index];
    if (ch === "\\") {
      index += 2;
      continue;
    }
    if (ch === quote) {
      return index + 1;
    }
    index += 1;
  }
  return line.length;
}

function scanNumber(line: string, start: number): number {
  let index = start;
  if (
    line[index] === "0" &&
    (line[index + 1] === "x" ||
      line[index + 1] === "X" ||
      line[index + 1] === "b" ||
      line[index + 1] === "B" ||
      line[index + 1] === "o" ||
      line[index + 1] === "O")
  ) {
    index += 2;
    while (index < line.length) {
      const ch = line[index];
      if (ch !== undefined && (isHexDigit(ch) || ch === "_")) {
        index += 1;
        continue;
      }
      break;
    }
    return index;
  }

  let hasDot = false;
  while (index < line.length) {
    const ch = line[index];
    if (ch !== undefined && (isDigit(ch) || ch === "_")) {
      index += 1;
      continue;
    }
    if (ch === "." && !hasDot) {
      const next = line[index + 1];
      if (next !== undefined && isDigit(next)) {
        hasDot = true;
        index += 1;
        continue;
      }
    }
    break;
  }

  const expChar = line[index];
  if (expChar === "e" || expChar === "E") {
    let expIndex = index + 1;
    if (line[expIndex] === "+" || line[expIndex] === "-") {
      expIndex += 1;
    }
    const expDigit = line[expIndex];
    if (expDigit !== undefined && isDigit(expDigit)) {
      index = expIndex + 1;
      while (index < line.length) {
        const ch = line[index];
        if (ch !== undefined && (isDigit(ch) || ch === "_")) {
          index += 1;
          continue;
        }
        break;
      }
    }
  }

  return index;
}

function tokenizeHtmlLine(line: string): readonly CodeSyntaxToken[] {
  const tokens: CodeSyntaxToken[] = [];
  let index = 0;

  while (index < line.length) {
    if (line.startsWith("<!--", index)) {
      const closeIndex = line.indexOf("-->", index + 4);
      const end = closeIndex === -1 ? line.length : closeIndex + 3;
      pushToken(tokens, "comment", line.slice(index, end));
      index = end;
      continue;
    }

    if (line[index] === "<") {
      let tagEnd = index + 1;
      if (line[tagEnd] === "/" || line[tagEnd] === "!") {
        tagEnd += 1;
      }
      pushToken(tokens, "punctuation", line.slice(index, tagEnd));
      index = tagEnd;

      const nameStart = index;
      while (index < line.length) {
        const ch = line[index];
        if (ch !== undefined && (isIdentPart(ch) || ch === "-" || ch === ":")) {
          index += 1;
          continue;
        }
        break;
      }
      if (index > nameStart) {
        pushToken(tokens, "keyword", line.slice(nameStart, index));
      }

      while (index < line.length) {
        const ch = line[index];
        if (ch === undefined) {
          break;
        }
        if (ch === ">") {
          pushToken(tokens, "punctuation", ">");
          index += 1;
          break;
        }
        if (ch === "/" && line[index + 1] === ">") {
          pushToken(tokens, "punctuation", "/>");
          index += 2;
          break;
        }
        if (ch === '"' || ch === "'") {
          const end = scanQuotedString(line, index, ch);
          pushToken(tokens, "string", line.slice(index, end));
          index = end;
          continue;
        }
        if (ch === "=") {
          pushToken(tokens, "punctuation", "=");
          index += 1;
          continue;
        }
        if (isIdentStart(ch) || ch === "-") {
          const attrStart = index;
          while (index < line.length) {
            const attrChar = line[index];
            if (
              attrChar !== undefined &&
              (isIdentPart(attrChar) || attrChar === "-" || attrChar === ":")
            ) {
              index += 1;
              continue;
            }
            break;
          }
          pushToken(tokens, "type", line.slice(attrStart, index));
          continue;
        }
        pushToken(tokens, "plain", ch);
        index += 1;
      }
      continue;
    }

    pushToken(tokens, "plain", line[index] ?? "");
    index += 1;
  }

  return tokens;
}

function tokenizeMarkdownLine(line: string): readonly CodeSyntaxToken[] {
  const tokens: CodeSyntaxToken[] = [];
  const trimmed = line.trimStart();

  if (trimmed.startsWith("```")) {
    return [{ kind: "comment", value: line }];
  }

  if (trimmed.startsWith("#")) {
    const leadingWhitespaceLength = line.length - trimmed.length;
    if (leadingWhitespaceLength > 0) {
      pushToken(tokens, "plain", line.slice(0, leadingWhitespaceLength));
    }
    let hashEnd = leadingWhitespaceLength;
    while (hashEnd < line.length && line[hashEnd] === "#") {
      hashEnd += 1;
    }
    pushToken(tokens, "punctuation", line.slice(leadingWhitespaceLength, hashEnd));
    if (hashEnd < line.length) {
      pushToken(tokens, "keyword", line.slice(hashEnd));
    }
    return tokens;
  }

  let index = 0;
  while (index < line.length) {
    const ch = line[index];
    if (ch === undefined) {
      break;
    }
    if (ch === "`") {
      const closeIndex = line.indexOf("`", index + 1);
      const end = closeIndex === -1 ? line.length : closeIndex + 1;
      pushToken(tokens, "string", line.slice(index, end));
      index = end;
      continue;
    }
    if (
      ch === "[" ||
      ch === "]" ||
      ch === "(" ||
      ch === ")" ||
      ch === "*" ||
      ch === ">" ||
      ch === "_"
    ) {
      pushToken(tokens, "punctuation", ch);
      index += 1;
      continue;
    }
    pushToken(tokens, "plain", ch);
    index += 1;
  }

  return tokens;
}

function tokenizeCssLine(line: string): readonly CodeSyntaxToken[] {
  const tokens: CodeSyntaxToken[] = [];
  let index = 0;

  while (index < line.length) {
    const ch = line[index];
    if (ch === undefined) {
      break;
    }

    if (ch === "/" && line[index + 1] === "*") {
      const closeIndex = line.indexOf("*/", index + 2);
      const end = closeIndex === -1 ? line.length : closeIndex + 2;
      pushToken(tokens, "comment", line.slice(index, end));
      index = end;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const end = scanQuotedString(line, index, ch);
      pushToken(tokens, "string", line.slice(index, end));
      index = end;
      continue;
    }

    if (ch === "@") {
      let end = index + 1;
      while (end < line.length) {
        const next = line[end];
        if (next !== undefined && (isIdentPart(next) || next === "-")) {
          end += 1;
          continue;
        }
        break;
      }
      pushToken(tokens, "keyword", line.slice(index, end));
      index = end;
      continue;
    }

    if (ch === "#") {
      let end = index + 1;
      while (end < line.length) {
        const next = line[end];
        if (next !== undefined && isHexDigit(next)) {
          end += 1;
          continue;
        }
        break;
      }
      if (end - index === 4 || end - index === 5 || end - index === 7 || end - index === 9) {
        pushToken(tokens, "number", line.slice(index, end));
        index = end;
        continue;
      }
    }

    if (isDigit(ch)) {
      let end = scanNumber(line, index);
      while (end < line.length) {
        const unitChar = line[end];
        if (unitChar !== undefined && ((unitChar >= "a" && unitChar <= "z") || unitChar === "%")) {
          end += 1;
          continue;
        }
        break;
      }
      pushToken(tokens, "number", line.slice(index, end));
      index = end;
      continue;
    }

    if (isIdentStart(ch) || (ch === "-" && line[index + 1] === "-")) {
      let end = index + 1;
      while (end < line.length) {
        const next = line[end];
        if (next !== undefined && (isIdentPart(next) || next === "-")) {
          end += 1;
          continue;
        }
        break;
      }
      const word = line.slice(index, end);
      let lookahead = end;
      while (lookahead < line.length && line[lookahead] === " ") {
        lookahead += 1;
      }
      if (line[lookahead] === ":") {
        pushToken(tokens, "type", word);
      } else if (cssKeywords.has(word)) {
        pushToken(tokens, "keyword", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      index = end;
      continue;
    }

    if (punctuationChars.has(ch)) {
      pushToken(tokens, "punctuation", ch);
      index += 1;
      continue;
    }

    pushToken(tokens, "plain", ch);
    index += 1;
  }

  return tokens;
}

function tokenizeGenericCodeLine(
  line: string,
  language: Exclude<NormalizedLanguage, "html" | "markdown" | "css" | "plain">,
): readonly CodeSyntaxToken[] {
  const tokens: CodeSyntaxToken[] = [];
  let index = 0;

  while (index < line.length) {
    const ch = line[index];
    if (ch === undefined) {
      break;
    }

    if ((language === "js" || language === "json") && ch === "/" && line[index + 1] === "/") {
      pushToken(tokens, "comment", line.slice(index));
      break;
    }

    if (
      (language === "js" || language === "json" || language === "sql") &&
      ch === "/" &&
      line[index + 1] === "*"
    ) {
      const closeIndex = line.indexOf("*/", index + 2);
      const end = closeIndex === -1 ? line.length : closeIndex + 2;
      pushToken(tokens, "comment", line.slice(index, end));
      index = end;
      continue;
    }

    if ((language === "python" || language === "bash") && ch === "#") {
      pushToken(tokens, "comment", line.slice(index));
      break;
    }

    if (language === "sql" && ch === "-" && line[index + 1] === "-") {
      pushToken(tokens, "comment", line.slice(index));
      break;
    }

    if (ch === '"' || (ch === "'" && language !== "json") || (ch === "`" && language === "js")) {
      const end = scanQuotedString(line, index, ch);
      pushToken(tokens, "string", line.slice(index, end));
      index = end;
      continue;
    }

    if (language === "bash" && ch === "$") {
      let end = index + 1;
      if (line[end] === "{") {
        const closeBrace = line.indexOf("}", end + 1);
        end = closeBrace === -1 ? line.length : closeBrace + 1;
      } else {
        while (end < line.length) {
          const next = line[end];
          if (next !== undefined && (isIdentPart(next) || next === "?" || next === "#")) {
            end += 1;
            continue;
          }
          break;
        }
      }
      pushToken(tokens, "type", line.slice(index, end));
      index = end;
      continue;
    }

    if (isDigit(ch)) {
      const end = scanNumber(line, index);
      pushToken(tokens, "number", line.slice(index, end));
      index = end;
      continue;
    }

    if (isIdentStart(ch)) {
      let end = index + 1;
      while (end < line.length) {
        const next = line[end];
        if (next !== undefined && isIdentPart(next)) {
          end += 1;
          continue;
        }
        break;
      }
      const word = line.slice(index, end);

      if (language === "js") {
        if (jsKeywords.has(word)) {
          pushToken(tokens, "keyword", word);
        } else if (jsTypes.has(word) || isPascalCaseType(word)) {
          pushToken(tokens, "type", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      } else if (language === "json") {
        if (jsonKeywords.has(word)) {
          pushToken(tokens, "keyword", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      } else if (language === "python") {
        if (pythonKeywords.has(word)) {
          pushToken(tokens, "keyword", word);
        } else if (pythonTypes.has(word) || isPascalCaseType(word)) {
          pushToken(tokens, "type", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      } else if (language === "bash") {
        if (bashKeywords.has(word)) {
          pushToken(tokens, "keyword", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      } else {
        const upper = word.toUpperCase();
        if (sqlKeywords.has(upper)) {
          pushToken(tokens, "keyword", word);
        } else if (sqlTypes.has(upper)) {
          pushToken(tokens, "type", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      }

      index = end;
      continue;
    }

    if (punctuationChars.has(ch)) {
      pushToken(tokens, "punctuation", ch);
      index += 1;
      continue;
    }

    pushToken(tokens, "plain", ch);
    index += 1;
  }

  return tokens;
}

export function tokenizeCodeLine(line: string, language?: string): readonly CodeSyntaxToken[] {
  if (line.length === 0) {
    return [];
  }

  const normalized = normalizeLanguage(language);
  if (normalized === "plain") {
    return [{ kind: "plain", value: line }];
  }
  if (normalized === "html") {
    return tokenizeHtmlLine(line);
  }
  if (normalized === "markdown") {
    return tokenizeMarkdownLine(line);
  }
  if (normalized === "css") {
    return tokenizeCssLine(line);
  }

  return tokenizeGenericCodeLine(line, normalized);
}
