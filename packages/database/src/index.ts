export { createDb, closeAllConnections } from "./client.ts";
export type { Db } from "./client.ts";
export { runMigrations, MIGRATIONS_FOLDER } from "./migrate.ts";
export {
  tenants,
  tenantChannels,
  configVersions,
  modules,
  tenantModules,
  knowledgeItems,
  contacts,
  conversations,
  messages,
  leads,
  handoffs,
  events,
  users,
  auditLogs,
} from "./schema.ts";
export {
  configStatusEnum,
  knowledgeStatusEnum,
  conversationStatusEnum,
  conversationOwnerEnum,
  messageDirectionEnum,
  messageSenderEnum,
  messageStatusEnum,
  leadStatusEnum,
  handoffStatusEnum,
  userRoleEnum,
} from "./schema.ts";
