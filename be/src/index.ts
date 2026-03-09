import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  DefaultRequestHandler,
  InMemoryTaskStore,
} from '@a2a-js/sdk/server';
import {
  agentCardHandler,
  jsonRpcHandler,
} from '@a2a-js/sdk/server/express';
import { AgentCard, AGENT_CARD_PATH } from '@a2a-js/sdk';
import { TaskAgent } from './agent.js';
import { DemoAgentExecutor, A2UI_EXTENSION_URI } from './agentExecutor.js';
import {
  createRedisClient,
  RedisTaskStore,
  RedisSessionStore,
  InMemorySessionStore,
} from './redisStore.js';
import { createAuthRouter, jwtUserBuilder } from './auth.js';

async function main() {
  const host = process.env['HOST'] ?? 'localhost';
  const port = parseInt(process.env['PORT'] ?? '10002', 10);
  const baseUrl = process.env['BASE_URL'] ?? `http://${host}:${port}`;

  if (!process.env['GEMINI_API_KEY']) {
    console.error('GEMINI_API_KEY environment variable is required.');
    process.exit(1);
  }

  const agentCard: AgentCard = {
    name: 'Task Assistant',
    description: 'A helpful assistant that can perform actions with confirmation dialogs.',
    url: `${baseUrl}/`,
    version: '1.0.0',
    protocolVersion: '0.3.0',
    defaultInputModes: TaskAgent.SUPPORTED_CONTENT_TYPES,
    defaultOutputModes: TaskAgent.SUPPORTED_CONTENT_TYPES,
    capabilities: {
      streaming: true,
      extensions: [
        {
          uri: A2UI_EXTENSION_URI,
          description: 'A2UI extension for dynamic UI generation.',
          required: false,
        },
      ],
    },
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    security: [{ bearerAuth: [] }],
    skills: [
      {
        id: 'task_assistant',
        name: 'Task Assistant',
        description: 'Helps perform actions with confirmation for destructive operations.',
        tags: ['tasks', 'confirmation', 'actions'],
        examples: [
          'Delete my account',
          'Clear all data',
          'Send the email',
          'Place the order',
        ],
      },
    ],
  };

  const useRedis = process.env['REDIS_URL'] || process.env['USE_REDIS'] === 'true';

  let taskStore;
  let sessionStore;

  if (useRedis) {
    const redis = createRedisClient();
    taskStore = new RedisTaskStore(redis);
    sessionStore = new RedisSessionStore(redis);
    console.info('Using Redis for task and session storage.');
  } else {
    taskStore = new InMemoryTaskStore();
    sessionStore = new InMemorySessionStore();
    console.info('Using in-memory storage (set REDIS_URL or USE_REDIS=true for Redis).');
  }

  const agentExecutor = new DemoAgentExecutor(sessionStore);
  const requestHandler = new DefaultRequestHandler(
    agentCard,
    taskStore,
    agentExecutor,
  );

  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['*'],
    }),
  );

  app.use(createAuthRouter());

  app.use(
    `/${AGENT_CARD_PATH}`,
    agentCardHandler({ agentCardProvider: requestHandler }),
  );
  app.use(
    '/.well-known/agent.json',
    agentCardHandler({ agentCardProvider: requestHandler }),
  );

  app.use('/', jsonRpcHandler({ requestHandler, userBuilder: jwtUserBuilder }));

  app.listen(port, host, () => {
    console.info(`Task Assistant server running at http://${host}:${port}`);
    console.info(`Agent card: http://${host}:${port}/${AGENT_CARD_PATH}`);
    console.info(`JSON-RPC:   http://${host}:${port}/`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
