import type { FastifyRequest } from 'fastify';

export type Role = 'parent' | 'supervisor' | 'school' | 'admin';
export type AuthUser = { sub: string; role: Role; schoolId: string; sessionId: string };
export type AuthenticatedRequest = FastifyRequest & { user: AuthUser };

declare module '@fastify/jwt' {
  interface FastifyJWT { payload: AuthUser; user: AuthUser }
}

declare module 'fastify' {
  interface FastifyInstance { authenticate(request: FastifyRequest): Promise<void> }
}
