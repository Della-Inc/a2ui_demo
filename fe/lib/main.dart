import 'package:flutter/material.dart';
import 'package:genui/genui.dart';
import 'package:genui_a2ui/genui_a2ui.dart';
import 'package:logging/logging.dart';

import 'catalog/app_catalog.dart';

void main() {
  Logger.root.level = Level.INFO;
  Logger.root.onRecord.listen((record) {
    debugPrint(
      '${record.level.name}: ${record.time}: ${record.loggerName}: '
      '${record.message}',
    );
    if (record.error != null) debugPrint('${record.error}');
    if (record.stackTrace != null) debugPrint('${record.stackTrace}');
  });

  runApp(const App());
}

class App extends StatelessWidget {
  const App({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'GenUI A2UI Demo',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: Colors.indigo,
        brightness: Brightness.light,
        useMaterial3: true,
      ),
      home: const ChatScreen(),
    );
  }
}

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _textController = TextEditingController();
  final ScrollController _scrollController = ScrollController();

  late final A2uiMessageProcessor _processor;
  late final A2uiContentGenerator _contentGenerator;
  late final GenUiConversation _conversation;

  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  void _init() {
    _processor = A2uiMessageProcessor(catalogs: [appCatalog]);

    _contentGenerator = A2uiContentGenerator(
      serverUrl: Uri.parse('http://localhost:10002'),
    );

    _conversation = GenUiConversation(
      contentGenerator: _contentGenerator,
      a2uiMessageProcessor: _processor,
      onSurfaceAdded: (_) {
        _scrollToBottom();
        setState(() {});
      },
      onSurfaceUpdated: (_) => setState(() {}),
      onTextResponse: (_) {
        _scrollToBottom();
        setState(() {});
      },
      onError: (error) {
        debugPrint('GenUI error: ${error.error}');
        setState(() {});
      },
    );

    setState(() => _initialized = true);
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _handleSubmit(String text) {
    if (text.trim().isEmpty) return;
    final isProcessing = _conversation.isProcessing.value;
    if (isProcessing) return;
    _textController.clear();
    _conversation.sendRequest(UserMessage.text(text.trim()));
    _scrollToBottom();
    setState(() {});
  }

  @override
  void dispose() {
    _conversation.dispose();
    _textController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Task Assistant'),
        centerTitle: true,
        backgroundColor: colorScheme.surface,
        surfaceTintColor: colorScheme.surfaceTint,
      ),
      body: _initialized
          ? Column(
              children: [
                Expanded(child: _buildMessageList(theme, colorScheme)),
                ValueListenableBuilder<bool>(
                  valueListenable: _conversation.isProcessing,
                  builder: (context, isProcessing, _) {
                    if (!isProcessing) return const SizedBox.shrink();
                    return LinearProgressIndicator(
                      minHeight: 2,
                      color: colorScheme.primary,
                      backgroundColor: colorScheme.surfaceContainerHighest,
                    );
                  },
                ),
                _buildInputBar(theme, colorScheme),
              ],
            )
          : const Center(child: CircularProgressIndicator()),
    );
  }

  Widget _buildMessageList(ThemeData theme, ColorScheme colorScheme) {
    return ValueListenableBuilder<List<ChatMessage>>(
      valueListenable: _conversation.conversation,
      builder: (context, messages, _) {
        if (messages.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.chat_bubble_outline,
                    size: 64,
                    color: colorScheme.onSurfaceVariant.withAlpha(100),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Ask me to do something!',
                    style: theme.textTheme.titleMedium?.copyWith(
                      color: colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Try "Delete my account" or "Send the report"',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colorScheme.onSurfaceVariant.withAlpha(150),
                    ),
                  ),
                ],
              ),
            ),
          );
        }

        return ListView.builder(
          controller: _scrollController,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          itemCount: messages.length,
          itemBuilder: (context, index) {
            final message = messages[index];
            return _buildMessage(message, theme, colorScheme);
          },
        );
      },
    );
  }

  Widget _buildMessage(
    ChatMessage message,
    ThemeData theme,
    ColorScheme colorScheme,
  ) {
    return switch (message) {
      UserMessage(:final text) => _buildBubble(
          text: text,
          isUser: true,
          theme: theme,
          colorScheme: colorScheme,
        ),
      AiTextMessage(:final text) => _buildBubble(
          text: text,
          isUser: false,
          theme: theme,
          colorScheme: colorScheme,
        ),
      AiUiMessage(:final surfaceId) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Align(
            alignment: Alignment.centerLeft,
            child: GenUiSurface(
              host: _processor,
              surfaceId: surfaceId,
            ),
          ),
        ),
      _ => const SizedBox.shrink(),
    };
  }

  Widget _buildBubble({
    required String text,
    required bool isUser,
    required ThemeData theme,
    required ColorScheme colorScheme,
  }) {
    if (text.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Align(
        alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
        child: Container(
          constraints: BoxConstraints(
            maxWidth: MediaQuery.of(context).size.width * 0.75,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: isUser
                ? colorScheme.primaryContainer
                : colorScheme.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(16).copyWith(
              bottomRight: isUser ? const Radius.circular(4) : null,
              bottomLeft: !isUser ? const Radius.circular(4) : null,
            ),
          ),
          child: Text(
            text,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: isUser
                  ? colorScheme.onPrimaryContainer
                  : colorScheme.onSurface,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildInputBar(ThemeData theme, ColorScheme colorScheme) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 8, 8, 16),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        border: Border(
          top: BorderSide(color: colorScheme.outlineVariant, width: 0.5),
        ),
      ),
      child: SafeArea(
        top: false,
        child: ValueListenableBuilder<bool>(
          valueListenable: _conversation.isProcessing,
          builder: (context, isProcessing, _) => Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _textController,
                  enabled: !isProcessing,
                  onSubmitted: _handleSubmit,
                  textInputAction: TextInputAction.send,
                  decoration: InputDecoration(
                    hintText: isProcessing
                        ? 'Waiting for response...'
                        : 'Type a message...',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(24),
                      borderSide: BorderSide.none,
                    ),
                    filled: true,
                    fillColor: colorScheme.surfaceContainerHigh,
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 10,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                onPressed: isProcessing
                    ? null
                    : () => _handleSubmit(_textController.text),
                icon: const Icon(Icons.send),
                style: IconButton.styleFrom(
                  backgroundColor: colorScheme.primary,
                  foregroundColor: colorScheme.onPrimary,
                  disabledBackgroundColor: colorScheme.surfaceContainerHighest,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
