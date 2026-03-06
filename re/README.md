# re — React Frontend

A chat-based web client built with **React 19** that renders A2UI components returned by the backend agent.

## What It Does

- Provides a chat interface to communicate with an A2A backend agent
- Receives A2UI messages from the agent and renders them as live, interactive UI components
- Ships a custom `ConfirmationDialog` component alongside the standard A2UI catalog
- Dispatches user actions (button clicks, confirmations) back to the agent via the A2A protocol

## Tech Stack

- **UI**: React 19 + TypeScript
- **Build**: Vite 6
- **Styling**: Tailwind CSS 4
- **A2UI**: `@a2ui-sdk/react` for component rendering and data binding
- **Icons**: Lucide React

## Project Structure

```
src/
├── App.tsx                # Chat screen, ConfirmationDialog component, A2UI integration
├── main.tsx               # React entry point
├── services/
│   └── a2aClient.ts       # A2A JSON-RPC client (message sending, action dispatching)
├── index.css              # Tailwind imports and theme styles
└── vite-env.d.ts          # Vite type declarations
```

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Make sure a backend (`be/` or `or/`) is running on port 10002.

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser.
