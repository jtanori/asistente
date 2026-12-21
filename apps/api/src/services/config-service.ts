import { and, desc, eq } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import type { TenantConfig } from "@ab/config";
import { configVersions } from "@ab/database";
import type { Db } from "@ab/database";
import type { Logger } from "../logger.ts";

export interface LatestDraft {
  config: Record<string, unknown>;
  version: number;
}

export class ConfigService {
  private readonly db: Db;
  private readonly logger: Logger | undefined;
  /** §3.4: one entry per tenant, invalidated on publish (same process). */
  private readonly cache = new Map<string, TenantConfig>();
  private reads = 0;

  constructor(db: Db, logger?: Logger) {
    this.db = db;
    this.logger = logger;
  }

  /** Number of actual database reads — the assertion used by the cache test. */
  get readCount(): number {
    return this.reads;
  }

  /**
   * Single-instance assumption: the cache lives in this process, so publishing
   * config must call invalidate() — which the settings route does. A second API
   * instance would need its own invalidation (or no cache at all).
   */
  invalidate(tenantId?: string): void {
    if (tenantId) this.cache.delete(tenantId);
    else this.cache.clear();
  }

  /**
   * Published config for a tenant, validated again on read.
   * Fail closed: a stored config that no longer validates is treated as absent.
   */
  async getPublishedConfig(tenantId: string): Promise<TenantConfig | null> {
    const cached = this.cache.get(tenantId);
    if (cached) return cached;

    this.reads += 1;
    const rows = await this.db
      .select()
      .from(configVersions)
      .where(and(eq(configVersions.tenantId, tenantId), eq(configVersions.status, "published")))
      .orderBy(desc(configVersions.version))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const validated = validatePublishConfig(row.config);
    if (!validated.ok) {
      this.logger?.warn(
        { tenantId, version: row.version, issues: validated.issues },
        "stored published config failed validation, failing closed",
      );
      return null;
    }

    // Only successful validations are cached — an invalid config must keep
    // failing closed on every read (fail-closed rule unchanged).
    this.cache.set(tenantId, validated.config);
    return validated.config;
  }

  async getLatestDraft(tenantId: string): Promise<LatestDraft | null> {
    const rows = await this.db
      .select({ config: configVersions.config, version: configVersions.version })
      .from(configVersions)
      .where(and(eq(configVersions.tenantId, tenantId), eq(configVersions.status, "draft")))
      .orderBy(desc(configVersions.version))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return { config: row.config as Record<string, unknown>, version: row.version };
  }
}
