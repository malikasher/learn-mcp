# Step 01 — Hello World MCP Server

## What I Built

An MCP server deployed on Cloudflare Workers with two tools:

- **greet** — returns a personalised greeting
- **get_time** — returns the current time for a given timezone

Connected to both Claude and ChatGPT via a custom connector URL:
https://learn-mcp-step-01.malikasher.workers.dev/mcp

## What Surprised Me

Using an MCP connector with ChatGPT for the first time, and scaffolding a Cloudflare Worker project with `cf init` — both were simpler than expected.

## What I'd Do Differently

Claude invokes the connector automatically in conversation, while ChatGPT requires you to explicitly invoke it each time to get the right output. Next time I'd test both clients side by side from the start to catch this earlier.

## Screenshots

- `claude.png` — Claude using greet and get_time via the Step 01 connector
- `chatgpt.png` — ChatGPT using the Step 01 connector
