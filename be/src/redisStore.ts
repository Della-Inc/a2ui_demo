import Redis from 'ioredis';
import { TaskStore, ServerCallContext } from '@a2a-js/sdk/server';
import { Task } from '@a2a-js/sdk';
import { Content } from '@google/genai';

const TASK_PREFIX = 'a2ui:task:';
const SESSION_PREFIX = 'a2ui:session:';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface SessionStore {
  get(sessionId: string): Promise<Content[]>;
  set(sessionId: string, history: Content[]): Promise<void>;
}

export class RedisTaskStore implements TaskStore {
  constructor(
    private readonly redis: Redis,
    private readonly ttl = DEFAULT_TTL_SECONDS,
  ) {}

  async save(task: Task, _context?: ServerCallContext): Promise<void> {
    const key = TASK_PREFIX + task.id;
    await this.redis.set(key, JSON.stringify(task), 'EX', this.ttl);
  }

  async load(taskId: string, _context?: ServerCallContext): Promise<Task | undefined> {
    const raw = await this.redis.get(TASK_PREFIX + taskId);
    return raw ? (JSON.parse(raw) as Task) : undefined;
  }
}

export class RedisSessionStore implements SessionStore {
  constructor(
    private readonly redis: Redis,
    private readonly ttl = DEFAULT_TTL_SECONDS,
  ) {}

  async get(sessionId: string): Promise<Content[]> {
    const raw = await this.redis.get(SESSION_PREFIX + sessionId);
    return raw ? (JSON.parse(raw) as Content[]) : [];
  }

  async set(sessionId: string, history: Content[]): Promise<void> {
    await this.redis.set(
      SESSION_PREFIX + sessionId,
      JSON.stringify(history),
      'EX',
      this.ttl,
    );
  }
}

export class InMemorySessionStore implements SessionStore {
  private store = new Map<string, Content[]>();

  async get(sessionId: string): Promise<Content[]> {
    return this.store.get(sessionId) ?? [];
  }

  async set(sessionId: string, history: Content[]): Promise<void> {
    this.store.set(sessionId, history);
  }
}

export function createRedisClient(url?: string): Redis {
  const redisUrl = url ?? process.env['REDIS_URL'] ?? 'redis://localhost:6379';
  const client = new Redis(redisUrl);

  client.on('connect', () => console.info(`Redis connected: ${redisUrl}`));
  client.on('error', (err) => console.error('Redis error:', err));

  return client;
}
