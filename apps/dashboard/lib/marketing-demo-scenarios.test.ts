import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConversationDemo } from "@/components/marketing/conversation-demo";
import {
  getDemoScenario,
  listDemoScenarios,
  type MarketingDemoScenarioId,
} from "@/components/marketing/demo-scenarios";
import { buildWhatsAppLink } from "./marketing-demo";

const LOCALES = ["es", "en"] as const;
const SCENARIO_IDS: MarketingDemoScenarioId[] = ["agency", "restaurant"];

describe("shared marketing demo scenarios", () => {
  it("defines agency first and restaurant scenarios for both locales", () => {
    expect(listDemoScenarios()).toHaveLength(4);
    for (const id of SCENARIO_IDS) {
      for (const locale of LOCALES) {
        const scenario = getDemoScenario(id, locale);
        expect(scenario.id, `${id}/${locale}`).toBe(id);
        expect(scenario.locale, `${id}/${locale}`).toBe(locale);
        expect(scenario.messages.length, `${id}/${locale}`).toBeGreaterThanOrEqual(4);
        expect(scenario.messages.some((message) => message.from === "assistant")).toBe(true);
        expect(scenario.messages.some((message) => message.from === "customer")).toBe(true);
        expect(scenario.disclaimer, `${id}/${locale}`).toContain(
          locale === "es" ? "ilustrativa" : "Illustrative",
        );
        expect(scenario.status, `${id}/${locale}`).toMatch(/Pendiente|Pending/);
        expect(scenario.whatsAppMessage.trim().length, `${id}/${locale}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the agency scenario truthful: approved info + request capture, no CRM or confirmation claim", () => {
    for (const locale of LOCALES) {
      const scenario = getDemoScenario("agency", locale);
      const combined = [
        ...scenario.messages.map((message) => message.text),
        scenario.description,
        scenario.status ?? "",
      ].join(" ");
      expect(combined).toMatch(locale === "es" ? /Pendiente/i : /Pending/i);
      expect(combined).not.toMatch(/\bCRM\b|automatizaci[oó]n|automation/i);
      expect(combined).not.toMatch(
        locale === "es" ? /confirmad[ao] (tu|la) (solicitud|reserva)/i : /confirmed your (request|booking)/i,
      );
    }
  });

  it("renders the shared conversation demo with visible disclaimer and optional WhatsApp CTA", () => {
    const scenario = getDemoScenario("agency", "es");
    const href = buildWhatsAppLink("521555555555", scenario.whatsAppMessage);
    const html = renderToStaticMarkup(
      createElement(ConversationDemo, { content: scenario, whatsAppHref: href }),
    );
    expect(html).toContain('data-slot="conversation-demo"');
    expect(html).toContain('aria-labelledby="demo-heading"');
    expect(html).toContain('id="demo-heading"');
    expect(html).toContain('data-slot="conversation-disclaimer"');
    expect(html).toContain("Conversación ilustrativa");
    expect(html).toContain("Solicitud registrada");
    expect(html).toContain("https://wa.me/521555555555?text=");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain("<form");
  });

  it("uses localized fallback copy and omits external CTA when no number is configured", () => {
    const scenario = getDemoScenario("restaurant", "en");
    const html = renderToStaticMarkup(
      createElement(ConversationDemo, { content: scenario, whatsAppHref: null }),
    );
    expect(html).toContain("Illustrative conversation");
    expect(html).toContain("The WhatsApp demo account will be available soon.");
    expect(html).not.toContain("https://wa.me/");
    expect(html).not.toContain("<form");
  });
});
