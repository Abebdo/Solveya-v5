
import { createResponse } from './src/utils/cors';

export interface AuthResult {
  isAuthenticated: boolean;
  type: 'public' | 'admin';
  user?: string;
  error?: Response;
}

export function authenticate(request: Request, env: any): AuthResult {
  const authHeader = request.headers.get('Authorization');
  
  // 1. Check for Admin API Key
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    if (token === env.ADMIN_API_KEY) {
      return { isAuthenticated: true, type: 'admin', user: 'admin' };
    }
    // If token provided but invalid -> 401
    // return { isAuthenticated: false, type: 'public', error: createResponse({ error: "Invalid API Credentials" }, 401) };
  }

  // 2. Default to Public (Unauthenticated but allowed subject to rate limits)
  return { isAuthenticated: true, type: 'public', user: 'anonymous' };
}
