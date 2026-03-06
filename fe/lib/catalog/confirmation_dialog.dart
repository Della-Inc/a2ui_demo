import 'package:flutter/material.dart';
import 'package:genui/genui.dart';
import 'package:json_schema_builder/json_schema_builder.dart';

final _schema = S.object(
  description:
      'A confirmation dialog with a title, message, and two action buttons. '
      'Use for destructive or irreversible actions.',
  properties: {
    'title': A2uiSchemas.stringReference(
      description: 'The dialog title, e.g. "Are you sure?"',
    ),
    'message': A2uiSchemas.stringReference(
      description: 'Detailed description of what will happen.',
    ),
    'confirmLabel': A2uiSchemas.stringReference(
      description: 'Label for the confirm button, e.g. "Delete".',
    ),
    'cancelLabel': A2uiSchemas.stringReference(
      description: 'Label for the cancel button, e.g. "Cancel".',
    ),
    'cancelAction': A2uiSchemas.action(
      description: 'Action dispatched when the user taps Cancel.',
    ),
    'confirmAction': A2uiSchemas.action(
      description: 'Action dispatched when the user taps Confirm.',
    ),
  },
  required: ['title', 'message', 'cancelAction', 'confirmAction'],
);

extension type _DialogData.fromMap(Map<String, Object?> _json) {
  JsonMap? get title => _json['title'] as JsonMap?;
  JsonMap? get message => _json['message'] as JsonMap?;
  JsonMap? get confirmLabel => _json['confirmLabel'] as JsonMap?;
  JsonMap? get cancelLabel => _json['cancelLabel'] as JsonMap?;
  JsonMap? get cancelAction => _json['cancelAction'] as JsonMap?;
  JsonMap? get confirmAction => _json['confirmAction'] as JsonMap?;
}

final confirmationDialog = CatalogItem(
  name: 'ConfirmationDialog',
  dataSchema: _schema,
  exampleData: [
    () => '''
      [
        {
          "id": "root",
          "component": {
            "ConfirmationDialog": {
              "title": { "path": "/title" },
              "message": { "path": "/message" },
              "confirmLabel": { "path": "/confirmLabel" },
              "cancelLabel": { "path": "/cancelLabel" },
              "cancelAction": { "name": "cancel", "context": [{ "key": "action", "value": { "path": "/actionId" } }, { "key": "surfaceId", "value": { "path": "/surfaceId" } }] },
              "confirmAction": { "name": "confirm", "context": [{ "key": "action", "value": { "path": "/actionId" } }, { "key": "surfaceId", "value": { "path": "/surfaceId" } }] }
            }
          }
        }
      ]
    ''',
  ],
  widgetBuilder: (context) {
    final data = _DialogData.fromMap(context.data as Map<String, Object?>);

    return _ConfirmationDialogWidget(
      title: data.title,
      message: data.message,
      confirmLabel: data.confirmLabel,
      cancelLabel: data.cancelLabel,
      cancelAction: data.cancelAction,
      confirmAction: data.confirmAction,
      widgetId: context.id,
      dispatchEvent: context.dispatchEvent,
      dataContext: context.dataContext,
    );
  },
);

class _ConfirmationDialogWidget extends StatelessWidget {
  const _ConfirmationDialogWidget({
    this.title,
    this.message,
    this.confirmLabel,
    this.cancelLabel,
    this.cancelAction,
    this.confirmAction,
    required this.widgetId,
    required this.dispatchEvent,
    required this.dataContext,
  });

  final JsonMap? title;
  final JsonMap? message;
  final JsonMap? confirmLabel;
  final JsonMap? cancelLabel;
  final JsonMap? cancelAction;
  final JsonMap? confirmAction;
  final String widgetId;
  final DispatchEventCallback dispatchEvent;
  final DataContext dataContext;

  void _handleAction(JsonMap? actionData) {
    if (actionData == null) return;
    final actionName = actionData['name'] as String? ?? '';
    final List<Object?> contextDefinition =
        (actionData['context'] as List<Object?>?) ?? <Object?>[];
    final JsonMap resolvedCtx = resolveContext(dataContext, contextDefinition);
    dispatchEvent(
      UserActionEvent(
        name: actionName,
        sourceComponentId: widgetId,
        context: resolvedCtx,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    final titleNotifier = dataContext.subscribeToString(title);
    final messageNotifier = dataContext.subscribeToString(message);
    final confirmLabelNotifier = dataContext.subscribeToString(confirmLabel);
    final cancelLabelNotifier = dataContext.subscribeToString(cancelLabel);

    return Container(
      constraints: const BoxConstraints(maxWidth: 400),
      child: Card(
        elevation: 3,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    Icons.warning_amber_rounded,
                    color: colorScheme.error,
                    size: 28,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ValueListenableBuilder<String?>(
                      valueListenable: titleNotifier,
                      builder: (ctx, resolved, _) => Text(
                        resolved ?? '',
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ValueListenableBuilder<String?>(
                valueListenable: messageNotifier,
                builder: (ctx, resolved, _) => Text(
                  resolved ?? '',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
              const SizedBox(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  ValueListenableBuilder<String?>(
                    valueListenable: cancelLabelNotifier,
                    builder: (ctx, resolved, _) => OutlinedButton(
                      onPressed: () => _handleAction(cancelAction),
                      child: Text(resolved ?? 'Cancel'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  ValueListenableBuilder<String?>(
                    valueListenable: confirmLabelNotifier,
                    builder: (ctx, resolved, _) => FilledButton(
                      onPressed: () => _handleAction(confirmAction),
                      style: FilledButton.styleFrom(
                        backgroundColor: colorScheme.error,
                        foregroundColor: colorScheme.onError,
                      ),
                      child: Text(resolved ?? 'Confirm'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
