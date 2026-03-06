# fe — Flutter Frontend

A multi-platform chat client built with **Flutter** that renders A2UI components returned by the backend agent.

## What It Does

- Provides a Material 3 chat interface to communicate with an A2A backend agent
- Receives A2UI messages and renders them as native Flutter widgets via the `genui` / `genui_a2ui` packages
- Ships a custom `ConfirmationDialog` component alongside the standard catalog
- Dispatches user actions back to the agent through the A2A protocol
- Runs on Android, iOS, Web, macOS, Windows, and Linux

## Tech Stack

- **Framework**: Flutter (SDK ^3.11)
- **A2UI**: `genui` + `genui_a2ui` for component rendering
- **Schema**: `json_schema_builder` for schema-driven UI
- **Logging**: `logging` package

## Project Structure

```
lib/
├── main.dart                      # App entry point and ChatScreen widget
└── catalog/
    ├── app_catalog.dart           # Custom component catalog registration
    └── confirmation_dialog.dart   # ConfirmationDialog widget implementation
```

## Setup

1. Make sure you have Flutter SDK >= 3.11 installed.

2. Install dependencies:

   ```bash
   flutter pub get
   ```

3. Make sure a backend (`be/` or `or/`) is running on `http://localhost:10002`.

4. Run the app:

   ```bash
   flutter run
   ```

   For web specifically:

   ```bash
   flutter run -d chrome
   ```
