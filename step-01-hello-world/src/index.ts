import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// One Zod schema per input and output: it gives the TypeScript type, the
// runtime check and the JSON Schema the client sees in tools/list.
const GreetInput = z.object({
	name: z
		.string()
		.trim()
		.min(1)
		.max(100)
		.describe("The name of the person to greet, for example \"Ayesha\"."),
});
const GreetOutput = z.object({
	greeting: z.string().describe("The greeting text."),
});

const GetTimeInput = z.object({
	timezone: z
		.string()
		.min(1)
		.max(64)
		.optional()
		.describe(
			'An IANA time zone name such as "Asia/Karachi" or "America/New_York". Leave it out for UTC.',
		),
});
const GetTimeOutput = z.object({
	timezone: z.string().describe("The IANA time zone the time is shown in."),
	iso: z.string().describe("The current instant in ISO 8601 format, in UTC."),
	local: z.string().describe("The current date and time, written for people, in that time zone."),
});

// Returns true when the runtime knows the time zone (Intl throws a RangeError otherwise).
function isValidTimeZone(timezone: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: timezone });
		return true;
	} catch {
		return false;
	}
}

// The factory. createMcpHandler calls it on every request, so each request gets
// a fresh McpServer and nothing about one request can leak into another.
function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			description:
				"Greet a person by name. Use this when the user asks you to say hello to, welcome or greet someone.",
			inputSchema: GreetInput,
			outputSchema: GreetOutput,
			annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! Welcome to Stockroom's first MCP server.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Get the current date and time, optionally in a given IANA time zone. Use this when the user asks what time or date it is somewhere.",
			inputSchema: GetTimeInput,
			outputSchema: GetTimeOutput,
			// Not idempotent: the answer changes every second.
			annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
		},
		async ({ timezone }) => {
			const zone = timezone ?? "UTC";
			if (!isValidTimeZone(zone)) {
				// A clear, recoverable error the model can fix by retrying with a valid zone.
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `"${zone}" is not a valid IANA time zone. Try a name like "Asia/Karachi", "Europe/London" or "UTC".`,
						},
					],
				};
			}
			const now = new Date();
			const local = new Intl.DateTimeFormat("en-GB", {
				timeZone: zone,
				dateStyle: "full",
				timeStyle: "long",
			}).format(now);
			const result = { timezone: zone, iso: now.toISOString(), local };
			return {
				content: [{ type: "text", text: `It is ${local} in ${zone}.` }],
				structuredContent: result,
			};
		},
	);

	return server;
}

// Created once, when the Worker starts. It holds no request data, only the
// factory, so sharing it between requests is safe.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
