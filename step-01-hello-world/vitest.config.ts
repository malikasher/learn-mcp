import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
	// The first request loads the Worker and the MCP SDK, which can take a few seconds.
	test: { testTimeout: 30_000 },
});
