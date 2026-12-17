import type { CodeSyntaxToken } from "../types/code_syntax_token.js";

export class CodeTokenizer {
  static readonly #jsKeywords = new Set([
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

  static readonly #jsTypes = new Set([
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

  static readonly #jsonKeywords = new Set(["true", "false", "null"]);

  static readonly #cssKeywords = new Set([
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

  static readonly #pythonKeywords = new Set([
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

  static readonly #pythonTypes = new Set([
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

  static readonly #bashKeywords = new Set([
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

  static readonly #sqlKeywords = new Set([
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

  static readonly #sqlTypes = new Set([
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

  static readonly #punctuationChars = new Set([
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

  static tokenizeCodeLine(line: string, language?: string): readonly CodeSyntaxToken[] {
    if (line.length === 0) {
      return [];
    }

    const normalized = CodeTokenizer.#normalizeLanguage(language);
    if (normalized === "plain") {
      return [{ kind: "plain", value: line }];
    }
    if (normalized === "html") {
      return CodeTokenizer.#tokenizeHtmlLine(line);
    }
    if (normalized === "markdown") {
      return CodeTokenizer.#tokenizeMarkdownLine(line);
    }
    if (normalized === "css") {
      return CodeTokenizer.#tokenizeCssLine(line);
    }

    return CodeTokenizer.#tokenizeGenericCodeLine(line, normalized);
  }

  static #normalizeLanguage(
    language: string | undefined,
  ): "js" | "json" | "css" | "html" | "python" | "bash" | "sql" | "markdown" | "plain" {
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

  static #pushToken(tokens: CodeSyntaxToken[], kind: CodeSyntaxToken["kind"], value: string): void {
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

  static #isDigit(char: string): boolean {
    return char >= "0" && char <= "9";
  }

  static #isHexDigit(char: string): boolean {
    return (
      CodeTokenizer.#isDigit(char) || (char >= "a" && char <= "f") || (char >= "A" && char <= "F")
    );
  }

  static #isIdentStart(char: string): boolean {
    return (
      (char >= "a" && char <= "z") || (char >= "A" && char <= "Z") || char === "_" || char === "$"
    );
  }

  static #isIdentPart(char: string): boolean {
    return CodeTokenizer.#isIdentStart(char) || CodeTokenizer.#isDigit(char);
  }

  static #isPascalCaseType(word: string): boolean {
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

  static #scanQuotedString(line: string, start: number, quote: string): number {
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

  static #scanNumber(line: string, start: number): number {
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
        if (ch !== undefined && (CodeTokenizer.#isHexDigit(ch) || ch === "_")) {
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
      if (ch !== undefined && (CodeTokenizer.#isDigit(ch) || ch === "_")) {
        index += 1;
        continue;
      }
      if (ch === "." && !hasDot) {
        const next = line[index + 1];
        if (next !== undefined && CodeTokenizer.#isDigit(next)) {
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
      if (expDigit !== undefined && CodeTokenizer.#isDigit(expDigit)) {
        index = expIndex + 1;
        while (index < line.length) {
          const ch = line[index];
          if (ch !== undefined && (CodeTokenizer.#isDigit(ch) || ch === "_")) {
            index += 1;
            continue;
          }
          break;
        }
      }
    }

    return index;
  }

  static #tokenizeHtmlLine(line: string): readonly CodeSyntaxToken[] {
    const tokens: CodeSyntaxToken[] = [];
    let index = 0;

    while (index < line.length) {
      if (line.startsWith("<!--", index)) {
        const closeIndex = line.indexOf("-->", index + 4);
        const end = closeIndex === -1 ? line.length : closeIndex + 3;
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index, end));
        index = end;
        continue;
      }

      if (line[index] === "<") {
        let tagEnd = index + 1;
        if (line[tagEnd] === "/" || line[tagEnd] === "!") {
          tagEnd += 1;
        }
        CodeTokenizer.#pushToken(tokens, "punctuation", line.slice(index, tagEnd));
        index = tagEnd;

        const nameStart = index;
        while (index < line.length) {
          const ch = line[index];
          if (ch !== undefined && (CodeTokenizer.#isIdentPart(ch) || ch === "-" || ch === ":")) {
            index += 1;
            continue;
          }
          break;
        }
        if (index > nameStart) {
          CodeTokenizer.#pushToken(tokens, "keyword", line.slice(nameStart, index));
        }

        while (index < line.length) {
          const ch = line[index];
          if (ch === undefined) {
            break;
          }
          if (ch === ">") {
            CodeTokenizer.#pushToken(tokens, "punctuation", ">");
            index += 1;
            break;
          }
          if (ch === "/" && line[index + 1] === ">") {
            CodeTokenizer.#pushToken(tokens, "punctuation", "/>");
            index += 2;
            break;
          }
          if (ch === '"' || ch === "'") {
            const end = CodeTokenizer.#scanQuotedString(line, index, ch);
            CodeTokenizer.#pushToken(tokens, "string", line.slice(index, end));
            index = end;
            continue;
          }
          if (ch === "=") {
            CodeTokenizer.#pushToken(tokens, "punctuation", "=");
            index += 1;
            continue;
          }
          if (CodeTokenizer.#isIdentStart(ch) || ch === "-") {
            const attrStart = index;
            while (index < line.length) {
              const attrChar = line[index];
              if (
                attrChar !== undefined &&
                (CodeTokenizer.#isIdentPart(attrChar) || attrChar === "-" || attrChar === ":")
              ) {
                index += 1;
                continue;
              }
              break;
            }
            CodeTokenizer.#pushToken(tokens, "type", line.slice(attrStart, index));
            continue;
          }
          CodeTokenizer.#pushToken(tokens, "plain", ch);
          index += 1;
        }
        continue;
      }

      CodeTokenizer.#pushToken(tokens, "plain", line[index] ?? "");
      index += 1;
    }

    return tokens;
  }

  static #tokenizeMarkdownLine(line: string): readonly CodeSyntaxToken[] {
    const tokens: CodeSyntaxToken[] = [];
    const trimmed = line.trimStart();

    if (trimmed.startsWith("```")) {
      return [{ kind: "comment", value: line }];
    }

    if (trimmed.startsWith("#")) {
      const leadingWhitespaceLength = line.length - trimmed.length;
      if (leadingWhitespaceLength > 0) {
        CodeTokenizer.#pushToken(tokens, "plain", line.slice(0, leadingWhitespaceLength));
      }
      let hashEnd = leadingWhitespaceLength;
      while (hashEnd < line.length && line[hashEnd] === "#") {
        hashEnd += 1;
      }
      CodeTokenizer.#pushToken(tokens, "punctuation", line.slice(leadingWhitespaceLength, hashEnd));
      if (hashEnd < line.length) {
        CodeTokenizer.#pushToken(tokens, "keyword", line.slice(hashEnd));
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
        CodeTokenizer.#pushToken(tokens, "string", line.slice(index, end));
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
        CodeTokenizer.#pushToken(tokens, "punctuation", ch);
        index += 1;
        continue;
      }
      CodeTokenizer.#pushToken(tokens, "plain", ch);
      index += 1;
    }

    return tokens;
  }

  static #tokenizeCssLine(line: string): readonly CodeSyntaxToken[] {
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
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index, end));
        index = end;
        continue;
      }

      if (ch === '"' || ch === "'") {
        const end = CodeTokenizer.#scanQuotedString(line, index, ch);
        CodeTokenizer.#pushToken(tokens, "string", line.slice(index, end));
        index = end;
        continue;
      }

      if (ch === "@") {
        let end = index + 1;
        while (end < line.length) {
          const next = line[end];
          if (next !== undefined && (CodeTokenizer.#isIdentPart(next) || next === "-")) {
            end += 1;
            continue;
          }
          break;
        }
        CodeTokenizer.#pushToken(tokens, "keyword", line.slice(index, end));
        index = end;
        continue;
      }

      if (ch === "#") {
        let end = index + 1;
        while (end < line.length) {
          const next = line[end];
          if (next !== undefined && CodeTokenizer.#isHexDigit(next)) {
            end += 1;
            continue;
          }
          break;
        }
        if (end - index === 4 || end - index === 5 || end - index === 7 || end - index === 9) {
          CodeTokenizer.#pushToken(tokens, "number", line.slice(index, end));
          index = end;
          continue;
        }
      }

      if (CodeTokenizer.#isDigit(ch)) {
        let end = CodeTokenizer.#scanNumber(line, index);
        while (end < line.length) {
          const unitChar = line[end];
          if (
            unitChar !== undefined &&
            ((unitChar >= "a" && unitChar <= "z") || unitChar === "%")
          ) {
            end += 1;
            continue;
          }
          break;
        }
        CodeTokenizer.#pushToken(tokens, "number", line.slice(index, end));
        index = end;
        continue;
      }

      if (CodeTokenizer.#isIdentStart(ch) || (ch === "-" && line[index + 1] === "-")) {
        let end = index + 1;
        while (end < line.length) {
          const next = line[end];
          if (next !== undefined && (CodeTokenizer.#isIdentPart(next) || next === "-")) {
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
          CodeTokenizer.#pushToken(tokens, "type", word);
        } else if (CodeTokenizer.#cssKeywords.has(word)) {
          CodeTokenizer.#pushToken(tokens, "keyword", word);
        } else {
          CodeTokenizer.#pushToken(tokens, "plain", word);
        }
        index = end;
        continue;
      }

      if (CodeTokenizer.#punctuationChars.has(ch)) {
        CodeTokenizer.#pushToken(tokens, "punctuation", ch);
        index += 1;
        continue;
      }

      CodeTokenizer.#pushToken(tokens, "plain", ch);
      index += 1;
    }

    return tokens;
  }

  static #tokenizeGenericCodeLine(
    line: string,
    language: "js" | "json" | "python" | "bash" | "sql",
  ): readonly CodeSyntaxToken[] {
    const tokens: CodeSyntaxToken[] = [];
    let index = 0;

    while (index < line.length) {
      const ch = line[index];
      if (ch === undefined) {
        break;
      }

      if ((language === "js" || language === "json") && ch === "/" && line[index + 1] === "/") {
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index));
        break;
      }

      if (
        (language === "js" || language === "json" || language === "sql") &&
        ch === "/" &&
        line[index + 1] === "*"
      ) {
        const closeIndex = line.indexOf("*/", index + 2);
        const end = closeIndex === -1 ? line.length : closeIndex + 2;
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index, end));
        index = end;
        continue;
      }

      if ((language === "python" || language === "bash") && ch === "#") {
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index));
        break;
      }

      if (language === "sql" && ch === "-" && line[index + 1] === "-") {
        CodeTokenizer.#pushToken(tokens, "comment", line.slice(index));
        break;
      }

      if (ch === '"' || (ch === "'" && language !== "json") || (ch === "`" && language === "js")) {
        const end = CodeTokenizer.#scanQuotedString(line, index, ch);
        CodeTokenizer.#pushToken(tokens, "string", line.slice(index, end));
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
            if (
              next !== undefined &&
              (CodeTokenizer.#isIdentPart(next) || next === "?" || next === "#")
            ) {
              end += 1;
              continue;
            }
            break;
          }
        }
        CodeTokenizer.#pushToken(tokens, "type", line.slice(index, end));
        index = end;
        continue;
      }

      if (CodeTokenizer.#isDigit(ch)) {
        const end = CodeTokenizer.#scanNumber(line, index);
        CodeTokenizer.#pushToken(tokens, "number", line.slice(index, end));
        index = end;
        continue;
      }

      if (CodeTokenizer.#isIdentStart(ch)) {
        let end = index + 1;
        while (end < line.length) {
          const next = line[end];
          if (next !== undefined && CodeTokenizer.#isIdentPart(next)) {
            end += 1;
            continue;
          }
          break;
        }
        const word = line.slice(index, end);

        if (language === "js") {
          if (CodeTokenizer.#jsKeywords.has(word)) {
            CodeTokenizer.#pushToken(tokens, "keyword", word);
          } else if (CodeTokenizer.#jsTypes.has(word) || CodeTokenizer.#isPascalCaseType(word)) {
            CodeTokenizer.#pushToken(tokens, "type", word);
          } else {
            CodeTokenizer.#pushToken(tokens, "plain", word);
          }
        } else if (language === "json") {
          if (CodeTokenizer.#jsonKeywords.has(word)) {
            CodeTokenizer.#pushToken(tokens, "keyword", word);
          } else {
            CodeTokenizer.#pushToken(tokens, "plain", word);
          }
        } else if (language === "python") {
          if (CodeTokenizer.#pythonKeywords.has(word)) {
            CodeTokenizer.#pushToken(tokens, "keyword", word);
          } else if (
            CodeTokenizer.#pythonTypes.has(word) ||
            CodeTokenizer.#isPascalCaseType(word)
          ) {
            CodeTokenizer.#pushToken(tokens, "type", word);
          } else {
            CodeTokenizer.#pushToken(tokens, "plain", word);
          }
        } else if (language === "bash") {
          if (CodeTokenizer.#bashKeywords.has(word)) {
            CodeTokenizer.#pushToken(tokens, "keyword", word);
          } else {
            CodeTokenizer.#pushToken(tokens, "plain", word);
          }
        } else {
          const upper = word.toUpperCase();
          if (CodeTokenizer.#sqlKeywords.has(upper)) {
            CodeTokenizer.#pushToken(tokens, "keyword", word);
          } else if (CodeTokenizer.#sqlTypes.has(upper)) {
            CodeTokenizer.#pushToken(tokens, "type", word);
          } else {
            CodeTokenizer.#pushToken(tokens, "plain", word);
          }
        }

        index = end;
        continue;
      }

      if (CodeTokenizer.#punctuationChars.has(ch)) {
        CodeTokenizer.#pushToken(tokens, "punctuation", ch);
        index += 1;
        continue;
      }

      CodeTokenizer.#pushToken(tokens, "plain", ch);
      index += 1;
    }

    return tokens;
  }

  tokenizeCodeLine(line: string, language?: string): readonly CodeSyntaxToken[] {
    return CodeTokenizer.tokenizeCodeLine(line, language);
  }
}
