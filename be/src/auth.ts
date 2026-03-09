import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthUser {
  isAuthenticated: boolean;
  userName: string;
}

const DEMO_USERS: Record<string, string> = {
  admin: 'admin',
  demo: 'demo',
};

function getJwtSecret(): string {
  return process.env['JWT_SECRET'] ?? 'a2ui-demo-secret-change-me';
}

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/auth/login', (req: Request, res: Response) => {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    if (DEMO_USERS[username] !== password) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = jwt.sign({ sub: username }, getJwtSecret(), {
      expiresIn: '24h',
    });

    res.json({ token, username });
  });

  return router;
}

export async function jwtUserBuilder(req: Request): Promise<AuthUser> {
  const authHeader = req.headers['authorization'];
  if (!authHeader?.startsWith('Bearer ')) {
    throw new Error('Unauthorized: missing or invalid Authorization header.');
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
    return {
      isAuthenticated: true,
      userName: (payload.sub as string) ?? 'unknown',
    };
  } catch {
    throw new Error('Unauthorized: invalid or expired token.');
  }
}
