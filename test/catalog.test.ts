import assert from "node:assert/strict";
import { test } from "node:test";
import { baselineModels, KNOWN_MODELS, modelsFromListing } from "../src/catalog.ts";

const URL = "https://api.example.test/api/v1";

test("takes the token limits from the listing and the rest from the table", () => {
	const [model] = modelsFromListing(
		{ data: [{ id: "qwen3.8-27b", display_name: "Qwen 3.8 27B", max_input_tokens: 200000, max_output_tokens: 150000 }] },
		URL,
	);
	assert.equal(model.name, "Qwen 3.8 27B");
	assert.equal(model.contextWindow, 200000);
	assert.equal(model.maxTokens, 150000);
	assert.equal(model.compat?.supportsMaxOutputTokens, false);
	assert.deepEqual(model.input, ["text", "image"]);
	assert.equal(model.reasoning, true);
	assert.equal(model.thinkingLevelMap?.off, "none");
	assert.equal(model.api, "openai-responses");
	assert.equal(model.baseUrl, URL);
});

test("falls back to the table when the listing has no limit", () => {
	const [model] = modelsFromListing({ data: [{ id: "glm-5.2" }] }, URL);
	assert.equal(model.contextWindow, KNOWN_MODELS["glm-5.2"].contextWindow);
	assert.equal(model.maxTokens, KNOWN_MODELS["glm-5.2"].contextWindow);
	assert.deepEqual(model.input, ["text"]);
});

test("lists every model the API returns", () => {
	const ids = modelsFromListing({ data: [{ id: "gemma-4-31b-it" }, { id: "qwen3.5-397b" }, { id: "glm-5.2" }] }, URL).map(
		(model) => model.id,
	);
	assert.deepEqual(ids, ["gemma-4-31b-it", "qwen3.5-397b", "glm-5.2"]);
});

test("offers an unknown model with conservative defaults", () => {
	const [model] = modelsFromListing({ data: [{ id: "new-model", max_input_tokens: 65536 }] }, URL);
	assert.equal(model.reasoning, false);
	assert.deepEqual(model.input, ["text"]);
	assert.equal(model.contextWindow, 65536);
	assert.equal(model.maxTokens, 65536);
});

test("models without a reasoning level table run with thinking off", () => {
	const [model] = modelsFromListing({ data: [{ id: "gemma-4-26b-a4b-it" }] }, URL);
	assert.equal(model.reasoning, false);
	assert.equal(model.thinkingLevelMap, undefined);
});

test("offers only the reasoning levels Adaption accepts", () => {
	const levels = (id: string) =>
		Object.values(modelsFromListing({ data: [{ id }] }, URL)[0].thinkingLevelMap ?? {}).filter(Boolean);
	assert.deepEqual(levels("qwen4-35b-a3b"), ["low", "high", "xhigh"]);
	assert.deepEqual(levels("deepseek-v4.1-flash-1017"), ["low", "high", "max"]);
});

test("rejects a response without a data list", () => {
	assert.throws(() => modelsFromListing({ error: "nope" }, URL));
});

test("baseline lists every known model", () => {
	assert.deepEqual(
		baselineModels(URL).map((model) => model.id),
		Object.keys(KNOWN_MODELS),
	);
});
