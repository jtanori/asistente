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
  catalogItems,
  contacts,
  conversations,
  messages,
  leads,
  handoffs,
  events,
  users,
  legalContent,
  auditLogs,
  marketingInquiries,
  knowledgeGapDispositions,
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
  platformRoleEnum,
  legalStatusEnum,
  marketingInquiryStatusEnum,
  knowledgeGapDispositionStatusEnum,
} from "./schema.ts";
