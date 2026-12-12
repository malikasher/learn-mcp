import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

// Since the 2026-07-28 spec there is no initialize handshake: every request
// carries the protocol version and client capabilities itself, and the
// Mcp-Method (and, for tools/call, Mcp-Name) headers must match the body.
const PROTOCOL_VERSION = "2026-07-28";

async function mcp(method: string, params: Record<string, unknown>, id: number, toolName?: string) {
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		Accept: "application/json, text/event-stream",
		"MCP-Protocol-Version": PROTOCOL_VERSION,
		"Mcp-Method": method,
	};
	if (toolName) headers["Mcp-Name"] = toolName;
	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers,
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method,
			params: {
				...params,
				_meta: {
					"io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
	expect(response.status).toBe(200);
	// The handler answers in JSON or as a one-event SSE stream; accept both.
	const text = await response.text();
	const json = text.trimStart().startsWith("{")
		? text
		: (text.split("\n").find((line) => line.startsWith("data:")) ?? "").slice(5);
	return JSON.parse(json) as { id: number; result?: any; error?: unknown }; // any: test-only JSON-RPC payload
}

function callTool(name: string, args: Record<string, unknown>, id: number) {
	return mcp("tools/call", { name, arguments: args }, id, name);
}

describe("learn-mcp-step-01", () => {
	it("lists the greet and get_time tools", async () => {
		const { result } = await mcp("tools/list", {}, 1);
		const names = result.tools.map((tool: { name: string }) => tool.name).sort();
		expect(names).toEqual(["get_time", "greet"]);
	});

	it("keeps 20 concurrent greet calls apart (no state between requests)", async () => {
		const names = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);
		const responses = await Promise.all(names.map((name, i) => callTool("greet", { name }, 100 + i)));
		responses.forEach((response, i) => {
			expect(response.id).toBe(100 + i);
			expect(response.result.structuredContent.greeting).toContain(names[i]);
			// No other request's name may appear in this response.
			for (const other of names) {
				if (other !== names[i]) expect(response.result.structuredContent.greeting).not.toContain(`${other}!`);
			}
		});
	});

	it("returns the time in the requested zone", async () => {
		const { result } = await callTool("get_time", { timezone: "Asia/Karachi" }, 2);
		expect(result.isError).toBeFalsy();
		expect(result.structuredContent.timezone).toBe("Asia/Karachi");
	});

	it("returns a recoverable error for an unknown time zone", async () => {
		const { result } = await callTool("get_time", { timezone: "Mars/Base" }, 3);
		expect(result.isError).toBe(true);
		expect(result.content[0].text).toContain("not a valid IANA time zone");
	});

	it("rejects a greet call without a name", async () => {
		const response = await callTool("greet", {}, 4);
		// Invalid input comes back as an error, never as a greeting.
		expect(response.error ?? response.result?.isError).toBeTruthy();
	});
});
