// A2UI schema for genui 0.7.0 published format.
// Message types: surfaceUpdate, beginRendering, dataModelUpdate, deleteSurface
// Component format: { "id": "...", "component": { "TypeName": { props } } }

const A2UI_MESSAGE_SCHEMA_JSON = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "A2UI Message Schema",
  "description": "Describes a JSON payload for an A2UI message used to dynamically construct and update user interfaces. A message MUST contain exactly ONE of the action properties.",
  "type": "object",
  "properties": {
    "surfaceUpdate": {
      "type": "object",
      "description": "Updates components on a surface.",
      "properties": {
        "surfaceId": { "type": "string" },
        "components": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "required": ["id", "component"],
            "properties": {
              "id": { "type": "string" },
              "component": { "type": "object" },
              "weight": { "type": "integer" }
            }
          }
        }
      },
      "required": ["surfaceId", "components"]
    },
    "beginRendering": {
      "type": "object",
      "description": "Signals the client to begin rendering a surface.",
      "properties": {
        "surfaceId": { "type": "string" },
        "root": { "type": "string", "description": "The ID of the root component." },
        "catalogId": { "type": "string" }
      },
      "required": ["surfaceId", "root"]
    },
    "dataModelUpdate": {
      "type": "object",
      "description": "Updates the data model for a surface.",
      "properties": {
        "surfaceId": { "type": "string" },
        "path": { "type": "string", "default": "/" },
        "contents": { "description": "The data to write." }
      },
      "required": ["surfaceId", "contents"]
    },
    "deleteSurface": {
      "type": "object",
      "description": "Deletes a surface.",
      "properties": {
        "surfaceId": { "type": "string" }
      },
      "required": ["surfaceId"]
    }
  },
  "$defs": {
    "DynamicString": {
      "oneOf": [
        { "type": "object", "properties": { "literalString": { "type": "string" } }, "required": ["literalString"] },
        { "type": "object", "properties": { "path": { "type": "string" } }, "required": ["path"] }
      ]
    },
    "Action": {
      "type": "object",
      "properties": {
        "name": { "type": "string", "description": "The action name dispatched to the server." },
        "context": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "key": { "type": "string" },
              "value": {
                "oneOf": [
                  { "type": "object", "properties": { "path": { "type": "string" } }, "required": ["path"] },
                  { "type": "object", "properties": { "literalString": { "type": "string" } }, "required": ["literalString"] }
                ]
              }
            },
            "required": ["key", "value"]
          }
        }
      },
      "required": ["name"]
    },
    "ComponentBase": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": { "type": "object" },
        "weight": { "type": "integer" }
      },
      "required": ["id", "component"]
    },
    "TextComponent": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": {
          "type": "object",
          "properties": {
            "Text": {
              "type": "object",
              "properties": {
                "text": { "$ref": "#/$defs/DynamicString" },
                "variant": { "type": "string", "enum": ["h1","h2","h3","h4","h5","caption","body"] }
              },
              "required": ["text"]
            }
          },
          "required": ["Text"]
        }
      },
      "required": ["id", "component"]
    },
    "ColumnComponent": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": {
          "type": "object",
          "properties": {
            "Column": {
              "type": "object",
              "properties": {
                "children": {
                  "type": "object",
                  "properties": {
                    "explicitList": { "type": "array", "items": { "type": "string" } }
                  },
                  "required": ["explicitList"]
                },
                "align": { "type": "string" }
              },
              "required": ["children"]
            }
          },
          "required": ["Column"]
        }
      },
      "required": ["id", "component"]
    },
    "RowComponent": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": {
          "type": "object",
          "properties": {
            "Row": {
              "type": "object",
              "properties": {
                "children": {
                  "type": "object",
                  "properties": {
                    "explicitList": { "type": "array", "items": { "type": "string" } }
                  },
                  "required": ["explicitList"]
                },
                "justify": { "type": "string" },
                "align": { "type": "string" }
              },
              "required": ["children"]
            }
          },
          "required": ["Row"]
        }
      },
      "required": ["id", "component"]
    },
    "ButtonComponent": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": {
          "type": "object",
          "properties": {
            "Button": {
              "type": "object",
              "properties": {
                "child": { "type": "string" },
                "action": { "$ref": "#/$defs/Action" },
                "primary": { "type": "boolean" }
              },
              "required": ["child", "action"]
            }
          },
          "required": ["Button"]
        }
      },
      "required": ["id", "component"]
    },
    "ConfirmationDialogComponent": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "component": {
          "type": "object",
          "properties": {
            "ConfirmationDialog": {
              "type": "object",
              "properties": {
                "title": { "$ref": "#/$defs/DynamicString" },
                "message": { "$ref": "#/$defs/DynamicString" },
                "confirmLabel": { "$ref": "#/$defs/DynamicString" },
                "cancelLabel": { "$ref": "#/$defs/DynamicString" },
                "cancelAction": { "$ref": "#/$defs/Action" },
                "confirmAction": { "$ref": "#/$defs/Action" }
              },
              "required": ["title", "message", "cancelAction", "confirmAction"]
            }
          },
          "required": ["ConfirmationDialog"]
        }
      },
      "required": ["id", "component"]
    },
    "anyComponent": {
      "oneOf": [
        { "$ref": "#/$defs/TextComponent" },
        { "$ref": "#/$defs/ColumnComponent" },
        { "$ref": "#/$defs/RowComponent" },
        { "$ref": "#/$defs/ButtonComponent" },
        { "$ref": "#/$defs/ConfirmationDialogComponent" }
      ]
    }
  }
}`;

export const A2UI_SCHEMA: string = A2UI_MESSAGE_SCHEMA_JSON;
export const A2UI_SCHEMA_OBJECT: { type: string; items: unknown } = {
  type: 'array',
  items: JSON.parse(A2UI_MESSAGE_SCHEMA_JSON),
};
