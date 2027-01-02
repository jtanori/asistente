import type { MessageKey, Translator } from "@/lib/i18n";

export interface HelpSection {
  id: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  nextKey: MessageKey;
  linkKey: MessageKey;
  href: string;
}

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: "setup",
    titleKey: "help.section.setup.title",
    bodyKey: "help.section.setup.body",
    nextKey: "help.section.setup.next",
    linkKey: "help.section.setup.link",
    href: "/onboarding",
  },
  {
    id: "knowledge",
    titleKey: "help.section.knowledge.title",
    bodyKey: "help.section.knowledge.body",
    nextKey: "help.section.knowledge.next",
    linkKey: "help.section.knowledge.link",
    href: "/knowledge",
  },
  {
    id: "knowledge-translations",
    titleKey: "help.section.knowledgeTranslations.title",
    bodyKey: "help.section.knowledgeTranslations.body",
    nextKey: "help.section.knowledgeTranslations.next",
    linkKey: "help.section.knowledgeTranslations.link",
    href: "/knowledge?view=translations",
  },
  {
    id: "knowledge-archives",
    titleKey: "help.section.knowledgeArchives.title",
    bodyKey: "help.section.knowledgeArchives.body",
    nextKey: "help.section.knowledgeArchives.next",
    linkKey: "help.section.knowledgeArchives.link",
    href: "/knowledge",
  },
  {
    id: "knowledge-information",
    titleKey: "help.section.knowledgeInformation.title",
    bodyKey: "help.section.knowledgeInformation.body",
    nextKey: "help.section.knowledgeInformation.next",
    linkKey: "help.section.knowledgeInformation.link",
    href: "/knowledge?view=information",
  },
  {
    id: "knowledge-faq",
    titleKey: "help.section.knowledgeFaq.title",
    bodyKey: "help.section.knowledgeFaq.body",
    nextKey: "help.section.knowledgeFaq.next",
    linkKey: "help.section.knowledgeFaq.link",
    href: "/knowledge?view=questions",
  },
  {
    id: "knowledge-gaps",
    titleKey: "help.section.knowledgeGaps.title",
    bodyKey: "help.section.knowledgeGaps.body",
    nextKey: "help.section.knowledgeGaps.next",
    linkKey: "help.section.knowledgeGaps.link",
    href: "/knowledge?view=gaps",
  },
  {
    id: "assistant",
    titleKey: "help.section.assistant.title",
    bodyKey: "help.section.assistant.body",
    nextKey: "help.section.assistant.next",
    linkKey: "help.section.assistant.link",
    href: "/assistant",
  },
  {
    id: "assistant-lead-fields",
    titleKey: "help.section.assistantLeadFields.title",
    bodyKey: "help.section.assistantLeadFields.body",
    nextKey: "help.section.assistantLeadFields.next",
    linkKey: "help.section.assistantLeadFields.link",
    href: "/assistant?tab=reservas",
  },
  {
    id: "assistant-preview",
    titleKey: "help.section.assistantPreview.title",
    bodyKey: "help.section.assistantPreview.body",
    nextKey: "help.section.assistantPreview.next",
    linkKey: "help.section.assistantPreview.link",
    href: "/assistant?preview=1",
  },
  {
    id: "assistant-safety",
    titleKey: "help.section.assistantSafety.title",
    bodyKey: "help.section.assistantSafety.body",
    nextKey: "help.section.assistantSafety.next",
    linkKey: "help.section.assistantSafety.link",
    href: "/assistant?tab=atencion-humana",
  },
  {
    id: "handoff",
    titleKey: "help.section.handoff.title",
    bodyKey: "help.section.handoff.body",
    nextKey: "help.section.handoff.next",
    linkKey: "help.section.handoff.link",
    href: "/assistant?tab=atencion-humana",
  },
  {
    id: "policies",
    titleKey: "help.section.policies.title",
    bodyKey: "help.section.policies.body",
    nextKey: "help.section.policies.next",
    linkKey: "help.section.policies.link",
    href: "/knowledge",
  },
  {
    id: "whatsapp",
    titleKey: "help.section.whatsapp.title",
    bodyKey: "help.section.whatsapp.body",
    nextKey: "help.section.whatsapp.next",
    linkKey: "help.section.whatsapp.link",
    href: "/settings#whatsapp",
  },
  {
    id: "settings-pack",
    titleKey: "help.section.settingsPack.title",
    bodyKey: "help.section.settingsPack.body",
    nextKey: "help.section.settingsPack.next",
    linkKey: "help.section.settingsPack.link",
    href: "/settings#negocio",
  },
  {
    id: "settings-notifications",
    titleKey: "help.section.settingsNotifications.title",
    bodyKey: "help.section.settingsNotifications.body",
    nextKey: "help.section.settingsNotifications.next",
    linkKey: "help.section.settingsNotifications.link",
    href: "/settings#avisos",
  },
  {
    id: "settings-integrations",
    titleKey: "help.section.settingsIntegrations.title",
    bodyKey: "help.section.settingsIntegrations.body",
    nextKey: "help.section.settingsIntegrations.next",
    linkKey: "help.section.settingsIntegrations.link",
    href: "/settings#integraciones",
  },
  {
    id: "settings-validation",
    titleKey: "help.section.settingsValidation.title",
    bodyKey: "help.section.settingsValidation.body",
    nextKey: "help.section.settingsValidation.next",
    linkKey: "help.section.settingsValidation.link",
    href: "/settings",
  },
  {
    id: "account",
    titleKey: "help.section.account.title",
    bodyKey: "help.section.account.body",
    nextKey: "help.section.account.next",
    linkKey: "help.section.account.link",
    href: "/settings#cuenta",
  },
];


function normalizeHelpText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function filterHelpSections(
  sections: readonly HelpSection[],
  query: string,
  t: Translator,
): HelpSection[] {
  const normalized = normalizeHelpText(query);
  if (!normalized) return [...sections];
  const tokens = normalized.split(" ");
  return sections.filter((section) => {
    const haystack = normalizeHelpText(
      [
        t(section.titleKey),
        t(section.bodyKey),
        t(section.nextKey),
        t(section.linkKey),
      ].join(" "),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}
