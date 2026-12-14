import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { healJson, parseHealedJson } from "../src/index.js";

describe("json-heal", () => {
  it("repairs truncated string and unclosed object", () => {
    const broken = '{"user": "Alice", "bio": "Building open source';
    const parsed = parseHealedJson<{ user: string; bio: string }>(broken);
    assert.equal(parsed.user, "Alice");
    assert.equal(parsed.bio, "Building open source");
  });

  it("repairs trailing commas and nested arrays", () => {
    const broken = '{"tags": ["ai", "typescript", ';
    const parsed = parseHealedJson<{ tags: string[] }>(broken);
    assert.deepEqual(parsed.tags, ["ai", "typescript"]);
  });

  it("completes truncated object key without value", () => {
    const broken = '{"status": "ok", "nextStep":';
    const parsed = parseHealedJson<{ status: string; nextStep: null }>(broken);
    assert.equal(parsed.status, "ok");
    assert.equal(parsed.nextStep, null);
  });

  it("strips markdown code fences and repairs partial literals", () => {
    const broken = '```json\n{"valid": tru';
    const parsed = parseHealedJson<{ valid: boolean }>(broken);
    assert.equal(parsed.valid, true);
  });
});

describe("json-heal truncation safety", () => {
  const documents = [
    '{"a":"x\\u00e9\\n y","b":[1,-2.5e+10,true,false,null],"c":{"d":{}},"e":[]}',
    '[{"k, \\"q":"v{["},12,"z"]',
    '{"n":-0.5E-3,"s":"\\\\"}',
  ];

  it("returns parseable JSON for every prefix of a valid document", () => {
    for (const document of documents) {
      for (let end = 1; end <= document.length; end++) {
        const prefix = document.slice(0, end);
        assert.doesNotThrow(() => parseHealedJson(prefix), prefix);
      }
    }
  });

  it("leaves complete documents unchanged in meaning", () => {
    for (const document of documents) {
      assert.deepEqual(parseHealedJson(document), JSON.parse(document));
    }
  });

  it("escapes control characters and handles single-line fences", () => {
    assert.equal(parseHealedJson('"line\tTab'), "line\tTab");
    assert.deepEqual(parseHealedJson('```json{"a":1}```'), { a: 1 });
  });

  it("throws on input that is not JSON", () => {
    assert.throws(() => parseHealedJson("hello"), SyntaxError);
  });
});
