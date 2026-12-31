import type { FastifyInstance } from "fastify";
import { marketingInquiries } from "@ab/database";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import type { AppDeps } from "../app-types.ts";

export const MARKETING_INQUIRY_INDUSTRIES = [
  "services",
  "restaurants",
  "vacation-rentals",
  "tours-experiences",
  "hotels",
  "other",
] as const;

/** Coarse API ceiling; the dashboard route enforces per-client-IP throttling. */
export const MARKETING_INQUIRY_API_RATE_LIMIT = {
  max: 30,
  timeWindow: "1 minute",
};

const optionalPhone = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .max(40)
    .regex(/^[+().\-\s\d]+$/, "invalid phone number")
    .optional(),
);

const optionalSourcePath = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .max(160)
    .refine((value) => value.startsWith("/") && !value.startsWith("//"), "invalid source path")
    .optional(),
);

export const marketingInquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  businessName: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(254),
  phone: optionalPhone,
  industry: z.enum(MARKETING_INQUIRY_INDUSTRIES),
  message: z.string().trim().min(10).max(2000),
  locale: z.enum(["es", "en"]).default("es"),
  consent: z.literal(true),
  sourcePath: optionalSourcePath,
  /** Honeypot: hidden field; filled values are treated as spam. */
  website: z.string().max(200).optional(),
});

export function registerMarketingRoutes(app: FastifyInstance, deps: AppDeps): void {
  app.post(
    "/api/public/inquiry",
    { config: { rateLimit: MARKETING_INQUIRY_API_RATE_LIMIT } },
    async (request, reply) => {
      const parsed = marketingInquirySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(422).send({
          error: "validation_failed",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // Bot trap: accept without storing so automated probes learn nothing.
      if (parsed.data.website?.trim()) {
        return reply.code(200).send({ ok: true });
      }

      const { name, businessName, email, phone, industry, message, locale, sourcePath } =
        parsed.data;
      const now = new Date();
      let inquiry: { id: string } | undefined;
      try {
        [inquiry] = await deps.db
          .insert(marketingInquiries)
          .values({
            locale,
            name,
            businessName,
            email,
            phone: phone ?? null,
            industry,
            message,
            sourcePath: sourcePath ?? null,
            status: "new",
            consentAt: now,
          })
          .returning({ id: marketingInquiries.id });
      } catch (error) {
        // Never log the driver error: DrizzleQueryError includes bound params (PII).
        deps.logger.error(
          { errorName: error instanceof Error ? error.name : "unknown" },
          "marketing inquiry insert failed",
        );
        return reply.code(503).send({ error: "inquiry_unavailable" });
      }

      if (!inquiry) {
        return reply.code(503).send({ error: "inquiry_unavailable" });
      }

      // Audit failure must not fail a stored submission; emit a PII-free alert.
      try {
        await writeAudit(deps.db, {
          tenantId: null,
          action: "marketing.inquiry.received",
          entityType: "marketing_inquiry",
          entityId: inquiry.id,
          details: { industry, locale, sourcePath: sourcePath ?? null },
        });
      } catch (error) {
        deps.logger.error(
          {
            inquiryId: inquiry.id,
            errorName: error instanceof Error ? error.name : "unknown",
          },
          "[ALERT] marketing inquiry audit failed",
        );
      }

      deps.logger.info(
        { inquiryId: inquiry.id, industry, locale },
        "marketing inquiry received",
      );

      return reply.code(201).send({ ok: true });
    },
  );
}
