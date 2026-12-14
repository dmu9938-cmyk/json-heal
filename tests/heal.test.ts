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
