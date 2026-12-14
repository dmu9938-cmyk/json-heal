/**
 * Repairs truncated or slightly malformed JSON strings emitted by streaming LLMs.
 * Zero runtime dependencies.
 */

type Frame = {
  close: "}" | "]";
  expect: "key" | "colon" | "value" | "comma";
  items: number;
};

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/;

export function healJson(rawInput: string): string {
  const input = stripFences(rawInput.trim());
  if (!input) {
    return "{}";
  }

  let out = "";
  const stack: Frame[] = [];

  /** Writes a key or value, adding any separator that goes before it. */
  const emit = (token: string, isString: boolean): void => {
    const frame = stack[stack.length - 1];
    if (!frame) {
      out += token;
      return;
    }
    if (frame.expect === "comma") {
      // Missing comma between two items.
      frame.expect = frame.close === "}" ? "key" : "value";
    }
    if (frame.expect === "key") {
      out += (frame.items > 0 ? "," : "") + token;
      // A non-string key is left as is so that JSON.parse reports it.
      frame.expect = isString ? "colon" : "comma";
      frame.items++;
    } else if (frame.expect === "colon") {
      out += token;
    } else {
      if (frame.close === "]") {
        out += frame.items > 0 ? "," : "";
        frame.items++;
      }
      out += token;
      frame.expect = "comma";
    }
  };

  /** Closes the innermost container, completing a dangling property first. */
  const closeFrame = (): void => {
    const frame = stack.pop()!;
    if (frame.close === "}") {
      if (frame.expect === "colon") out += ":null";
      else if (frame.expect === "value") out += "null";
    }
    out += frame.close;
  };

  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
    } else if (ch === '"') {
      const [token, next] = readString(input, i);
      emit(token, true);
      i = next;
    } else if (ch === "{" || ch === "[") {
      emit(ch, false);
      stack.push({ close: ch === "{" ? "}" : "]", expect: ch === "{" ? "key" : "value", items: 0 });
      i++;
    } else if (ch === "}" || ch === "]") {
      // Unmatched closing brackets are ignored.
      if (stack[stack.length - 1]?.close === ch) closeFrame();
      i++;
    } else if (ch === ":") {
      const frame = stack[stack.length - 1];
      if (frame?.expect === "colon") {
        out += ":";
        frame.expect = "value";
      }
      i++;
    } else if (ch === ",") {
      // Commas are re-inserted by emit(), which drops trailing and repeated ones.
      const frame = stack[stack.length - 1];
      if (frame?.expect === "comma") {
        frame.expect = frame.close === "}" ? "key" : "value";
      }
      i++;
    } else {
      let end = i + 1;
      while (end < input.length && !/[\s,:{}\[\]"]/.test(input[end])) end++;
      const word = input.slice(i, end);
      emit(end === input.length ? completeScalar(word) : word, false);
      i = end;
    }
  }

  while (stack.length > 0) closeFrame();
  return out;
}

/**
 * Repairs and parses a potentially incomplete JSON string into a typed value.
 * Throws a SyntaxError if the input cannot be repaired.
 */
export function parseHealedJson<T = unknown>(rawInput: string): T {
  return JSON.parse(healJson(rawInput)) as T;
}

/** Removes a surrounding markdown code fence, complete or still streaming. */
function stripFences(input: string): string {
  if (!input.startsWith("```")) return input;
  return input
    .replace(/^```[A-Za-z0-9_-]*/, "")
    .replace(/`{1,3}$/, "")
    .trim();
}

/** Reads the string starting at `start`; returns a valid JSON string and the next index. */
function readString(input: string, start: number): [string, number] {
  let token = '"';
  let i = start + 1;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '"') return [token + '"', i + 1];
    if (ch === "\\") {
      const next = input[i + 1];
      if (next === undefined) break;
      if (next === "u") {
        const hex = input.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          token += "\\u" + hex;
          i += 6;
          continue;
        }
        if (i + 2 + hex.length === input.length && /^[0-9a-fA-F]*$/.test(hex)) break;
        token += "\\\\u"; // Invalid escape: keep it as literal text.
      } else {
        token += '"\\/bfnrt'.includes(next) ? "\\" + next : "\\\\" + JSON.stringify(next).slice(1, -1);
      }
      i += 2;
      continue;
    }
    token += ch < " " ? JSON.stringify(ch).slice(1, -1) : ch;
    i++;
  }
  return [token + '"', input.length];
}

/** Completes a literal or number that was cut off at the end of the input. */
function completeScalar(word: string): string {
  const literal = ["true", "false", "null"].find((value) => value.startsWith(word));
  if (literal) return literal;
  if (word === "-") return "0";
  const number = NUMBER.exec(word)?.[0];
  if (number && /^(?:\.|[eE][+-]?)$/.test(word.slice(number.length))) return number;
  return word;
}
