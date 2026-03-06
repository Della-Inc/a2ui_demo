# A2UI Demo

A demonstration project showcasing the **A2UI** (Agent-to-UI) protocol — an extension to [A2A (Agent-to-Agent)](https://google.github.io/A2A/) that enables AI agents to dynamically generate and control user interfaces.

The project includes two interchangeable backend agents and two frontend clients that communicate via the A2A JSON-RPC protocol, with A2UI messages embedded in agent responses to declaratively build UI components on the client.

## Architecture

```
┌────────────┐         A2A JSON-RPC         ┌────────────────┐
│  Frontend   │ ◄─────────────────────────► │    Backend      │
│  (re / fe)  │    (with A2UI extension)    │   (be / or)     │
└────────────┘                              └───────┬────────┘
                                                    │
                                              ┌─────▼─────┐
                                              │   Redis    │
                                              │  (docker)  │
                                              └───────────┘
```

## Project Structure

| Folder | Description |
|--------|-------------|
| [`be/`](be/) | Backend agent server using **Google Gemini** |
| [`or/`](or/) | Backend agent server using **OpenRouter** (Claude, etc.) |
| [`re/`](re/) | Frontend client built with **React** + Tailwind CSS |
| [`fe/`](fe/) | Frontend client built with **Flutter** (multi-platform) |

## Prerequisites

- **Node.js** >= 18
- **Docker** (for Redis)
- **Flutter** SDK >= 3.11 (only if running the Flutter client)

## Quick Start

1. **Start Redis**

   ```bash
   docker compose up -d
   ```

2. **Start a backend** (pick one)

   ```bash
   # Google Gemini backend
   cd be && npm install && npm run dev

   # OR OpenRouter backend
   cd or && npm install && npm run dev
   ```

3. **Start a frontend** (pick one)

   ```bash
   # React frontend
   cd re && npm install && npm run dev

   # OR Flutter frontend
   cd fe && flutter pub get && flutter run
   ```

4. Open the frontend in your browser/device and send a message like _"Delete my account"_ to see the A2UI confirmation dialog in action.
