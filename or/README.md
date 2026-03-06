# or — Backend Agent (OpenRouter)

A2A-compliant agent server that uses **OpenRouter** (e.g. Claude, GPT, Gemini) to generate dynamic UI via the A2UI protocol.

## What It Does

- Exposes an [A2A](https://google.github.io/A2A/) JSON-RPC endpoint with the A2UI extension
- Accepts user messages, sends them to any OpenRouter-supported model, and returns A2UI component trees
- Validates generated UI JSON against the A2UI schema before sending it to clients
- Maintains conversation history in Redis (or in-memory as a fallback)

## Tech Stack

- **Runtime**: Node.js + TypeScript (ESM)
- **Framework**: Express
- **LLM**: OpenRouter via the `openai` SDK (OpenAI-compatible API)
- **Protocol**: `@a2a-js/sdk` for A2A server handling
- **Storage**: Redis via `ioredis` (optional, falls back to in-memory)
- **Validation**: `ajv` for JSON Schema

## Project Structure

```
src/
├── index.ts          # Express server setup, agent card, JSON-RPC routes
├── agent.ts          # Core agent — LLM calls, response validation, retry logic
├── agentExecutor.ts  # A2A executor — bridges SDK task lifecycle with the agent
├── a2uiSchema.ts     # A2UI JSON Schema definition
├── promptBuilder.ts  # System prompt construction
├── uiExamples.ts     # Example A2UI payloads for prompt context
└── redisStore.ts     # Redis and in-memory session/task stores
```

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables in `.env`:

   ```
   OPENROUTER_API_KEY=<your-openrouter-api-key>
   OPENROUTER_MODEL=anthropic/claude-haiku-4.5
   PORT=10002
   REDIS_URL=redis://localhost:6379
   USE_REDIS=true
   ```

3. Start Redis (from project root):

   ```bash
   docker compose up -d
   ```

4. Run the server:

   ```bash
   npm run dev
   ```

The agent card is available at `http://localhost:10002/.well-known/agent.json`.
