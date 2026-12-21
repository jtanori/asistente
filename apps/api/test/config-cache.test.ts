import { describe, expect, it } from "vitest";
import type { Db } from "@ab/database";
import { ConfigService } from "../src/services/config-service.ts";
import { publishedConfigFixture } from "./factories.ts";

/** Minimal chain that counts reads and serves one canned row. */
type Chain = {
  from: () => Chain;
  where: () => Chain;
  orderBy: () => Chain;
  limit: () => Promise<Array<{ config: Record<string, unknown> }>>;
};

function makeDb(config: Record<string, unknown> | null) {
  const state = { config, reads: 0 };
  const chain: Chain = {
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => {
      state.reads += 1;
      return Promise.resolve(state.config ? [{ config: state.config }] : []);
    },
  };
  const db = { select: () => chain } as unknown as Db;
  return { db, state };
}

describe("ConfigService cache (§3.4)", () => {
  it("performs one database read across repeated pipeline runs", async () => {
    const { db, state } = makeDb(publishedConfigFixture());
    const service = new ConfigService(db);

    await service.getPublishedConfig("tenant-1");
    await service.getPublishedConfig("tenant-1");
    await service.getPublishedConfig("tenant-1");

    expect(state.reads).toBe(1);
    expect(service.readCount).toBe(1);
  });

  it("serves the freshly published config after invalidate (read-after-publish)", async () => {
    const { db, state } = makeDb(publishedConfigFixture());
    const service = new ConfigService(db);

    const first = await service.getPublishedConfig("tenant-1");
    expect(first?.retentionDays).toBe(90);

    // a publish happens in this process with a different window
    state.config = { ...publishedConfigFixture(), retentionDays: 30 };

    const stale = await service.getPublishedConfig("tenant-1");
    expect(stale?.retentionDays).toBe(90);

    service.invalidate("tenant-1");

    const fresh = await service.getPublishedConfig("tenant-1");
    expect(fresh?.retentionDays).toBe(30);
    expect(state.reads).toBe(2);
  });

  it("never memoises an invalid config (fails closed on every read)", async () => {
    const { db, state } = makeDb({ schemaVersion: 1 });
    const service = new ConfigService(db);

    expect(await service.getPublishedConfig("tenant-1")).toBeNull();
    expect(await service.getPublishedConfig("tenant-1")).toBeNull();

    expect(state.reads).toBe(2);
    expect(service.readCount).toBe(2);
  });
});
