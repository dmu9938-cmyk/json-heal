/**
 * Repairs truncated or slightly malformed JSON strings emitted by streaming LLMs.
 * Zero runtime dependencies.
 */
export function healJson(rawInput: string): string {
  let input = rawInput.trim();
  if (!input) {
    return "{}";
  }

  // Strip surrounding markdown code fences if present
  if (input.startsWith("```")) {
    const firstNewline = input.indexOf("\n");
    if (firstNewline !== -1) {
      input = input.slice(firstNewline + 1);
    }
    if (input.endsWith("```")) {
      input = input.slice(0, -3);
    }
    input = input.trim();
  }

  let out = "";
  let inString = false;
  let escaped = false;
  const stack: Array<"{" | "["> = [];

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inString) {
      if (escaped) {
        escaped = false;
        out += ch;
      } else if (ch === "\\") {
        escaped = true;
        out += ch;
      } else if (ch === '"') {
        inString = false;
        out += ch;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else {
        out += ch;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch === "{" || ch === "[") {
      stack.push(ch);
      out += ch;
    } else if (ch === "}") {
      out = trimTrailingCommaAndSpace(out);
      if (stack[stack.length - 1] === "{") {
        stack.pop();
        out += "}";
      }
    } else if (ch === "]") {
      out = trimTrailingCommaAndSpace(out);
      if (stack[stack.length - 1] === "[") {
        stack.pop();
        out += "]";
      }
    } else {
      out += ch;
    }
  }

  if (inString) {
    if (escaped) {
      out = out.slice(0, -1);
    }
    out += '"';
  }

  out = out.trimEnd();

  // Complete partial boolean/null literals at EOF
  out = out.replace(/\b(t|tr|tru)$/, "true");
  out = out.replace(/\b(f|fa|fal|fals)$/, "false");
  out = out.replace(/\b(n|nu|nul)$/, "null");

  // Clean trailing decimal point or lone minus sign
  out = out.replace(/(\d)\.$/, "$1");
  out = out.replace(/([:\[,\s])-$|^-$/, "$10");

  // Handle truncated object property at EOF (e.g. `{"a": 1, "b":` or `{"a": 1, "b"`)
  if (stack[stack.length - 1] === "{") {
    if (out.endsWith(":")) {
      out += " null";
    } else if (/([,{]\s*"(?:\\.|[^"\\])*")\s*$/.test(out)) {
      out += ": null";
    }
  }

  out = trimTrailingCommaAndSpace(out);

  while (stack.length > 0) {
    const open = stack.pop();
    out += open === "{" ? "}" : "]";
  }

  return out;
}

/**
 * Repairs and parses a potentially incomplete JSON string into a typed value.
 */
export function parseHealedJson<T = unknown>(rawInput: string): T {
  const repaired = healJson(rawInput);
  return JSON.parse(repaired) as T;
}

function trimTrailingCommaAndSpace(value: string): string {
  return value.replace(/[,\s]+$/, "");
}
