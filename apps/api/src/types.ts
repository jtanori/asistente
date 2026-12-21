export interface AuthContext {
  userId: string;
  tenantId: string;
  role: string;
  /** B5: the token was issued before the password was changed. */
  mustChangePassword: boolean;
}

declare module "fastify" {
  interface FastifyRequest {
    /** Raw JSON body string, kept for Meta HMAC verification. */
    rawBody?: string;
    /** Set by the authenticate preHandler. */
    auth?: AuthContext;
  }
}
