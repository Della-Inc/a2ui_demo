export function getUiExamples(): string {
  return `
---BEGIN CONFIRMATION_DIALOG_EXAMPLE---
Each A2UI message is a SEPARATE JSON object. You MUST output them as a JSON array.
The sequence is: surfaceUpdate (send components), dataModelUpdate (send data), beginRendering (signal to render).

IMPORTANT: The dataModelUpdate MUST include "surfaceId" as a field in "contents" with the SAME value as the surface's surfaceId.
Both cancelAction and confirmAction MUST include a context entry with key "surfaceId" that references { "path": "/surfaceId" }.
This allows the client to send the surfaceId back so the server can delete the dialog after the action.

[
  { "surfaceUpdate": {
    "surfaceId": "confirmation_abc",
    "components": [
      { "id": "root", "component": {
        "ConfirmationDialog": {
          "title": { "path": "/title" },
          "message": { "path": "/message" },
          "confirmLabel": { "path": "/confirmLabel" },
          "cancelLabel": { "path": "/cancelLabel" },
          "cancelAction": { "name": "cancel", "context": [{ "key": "action", "value": { "path": "/actionId" } }, { "key": "surfaceId", "value": { "path": "/surfaceId" } }] },
          "confirmAction": { "name": "confirm", "context": [{ "key": "action", "value": { "path": "/actionId" } }, { "key": "surfaceId", "value": { "path": "/surfaceId" } }] }
        }
      } }
    ]
  } },
  { "dataModelUpdate": {
    "surfaceId": "confirmation_abc",
    "path": "/",
    "contents": {
      "title": "Are you sure?",
      "message": "Are you sure you want to delete this item? This action cannot be undone.",
      "confirmLabel": "Delete",
      "cancelLabel": "Cancel",
      "actionId": "delete_item",
      "surfaceId": "confirmation_abc"
    }
  } },
  { "beginRendering": {
    "surfaceId": "confirmation_abc",
    "root": "root",
    "catalogId": "a2ui.org:standard_catalog_0_8_0"
  } }
]
---END CONFIRMATION_DIALOG_EXAMPLE---

---BEGIN TEXT_RESPONSE_EXAMPLE---
[
  { "surfaceUpdate": {
    "surfaceId": "response_xyz",
    "components": [
      { "id": "root", "component": { "Column": { "children": { "explicitList": ["msg-text"] } } } },
      { "id": "msg-text", "component": { "Text": { "text": { "path": "/text" } } } }
    ]
  } },
  { "dataModelUpdate": {
    "surfaceId": "response_xyz",
    "path": "/",
    "contents": { "text": "Your item has been deleted successfully." }
  } },
  { "beginRendering": {
    "surfaceId": "response_xyz",
    "root": "root",
    "catalogId": "a2ui.org:standard_catalog_0_8_0"
  } }
]
---END TEXT_RESPONSE_EXAMPLE---
`;
}
