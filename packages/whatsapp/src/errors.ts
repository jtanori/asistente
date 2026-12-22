const META_ERROR_ACTIONS = new Map<string, string>([
  [
    "131030",
    "Recipient phone number is not in the test number allowlist. Add it in Meta > WhatsApp > API Setup, or use a production number.",
  ],
  [
    "131047",
    "The 24-hour messaging window expired. Use an approved template to start a new conversation.",
  ],
  [
    "131026",
    "Message not delivered. Check that the recipient has an active WhatsApp account.",
  ],
  ["190", "Access token is invalid or expired. Rotate WHATSAPP_ACCESS_TOKEN."],
]);

/** Suggested operator action for a known Meta Cloud API error code. */
export function metaErrorAction(code: string | number): string | undefined {
  return META_ERROR_ACTIONS.get(String(code).trim());
}
