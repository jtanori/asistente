import { createHmac, randomUUID } from "node:crypto";
import { loadEnv } from "../src/env.ts";

/**
 * Local webhook simulator. Builds a realistic Meta-shaped payload, signs it
 * with META_APP_SECRET (the real signature path) and POSTs it to the API.
 *
 *   pnpm simulate:inbound "<text>" [from] [phoneNumberId] [url] [--id wamid.SIM.x]
 */

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv: string[]): {
  text: string;
  from: string;
  phoneNumberId: string;
  url: string;
  id?: string;
} {
  const positional: string[] = [];
  let id: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--id") {
      id = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg !== undefined) positional.push(arg);
  }

  const text = positional[0];
  if (!text) {
    throw new Error(
      'Usage: pnpm simulate:inbound "<text>" [from] [phoneNumberId] [url] [--id wamid]',
    );
  }

  return {
    text,
    from: positional[1] ?? "+526381124471",
    phoneNumberId: positional[2] ?? "",
    url: positional[3] ?? "http://127.0.0.1:3001/webhooks/whatsapp",
    id,
  };
}

const env = loadEnv();
const args = parseArgs(process.argv.slice(2));
const phoneNumberId = args.phoneNumberId || env.SEED_WA_PHONE_NUMBER_ID || "17841401234567890";
const wamid = args.id ?? `wamid.SIM.${randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase()}`;

const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "SIM_WABA_ID",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: {
              display_phone_number: "526381002233",
              phone_number_id: phoneNumberId,
            },
            contacts: [{ profile: { name: "Cliente Simulado" }, wa_id: args.from }],
            messages: [
              {
                from: args.from,
                id: wamid,
                timestamp: String(Math.floor(Date.now() / 1000)),
                type: "text",
                text: { body: args.text },
              },
            ],
          },
        },
      ],
    },
  ],
};

const rawBody = JSON.stringify(payload);
const signature = `sha256=${createHmac("sha256", env.META_APP_SECRET).update(rawBody).digest("hex")}`;

const response = await fetch(args.url, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-hub-signature-256": signature,
  },
  body: rawBody,
});

const responseBody = await response.text();

console.log(`POST ${args.url}`);
console.log(`from: ${args.from}  phone_number_id: ${phoneNumberId}`);
console.log(`wamid: ${wamid}`);
console.log(`status: ${response.status}`);
console.log(`response: ${responseBody}`);

if (!response.ok) {
  process.exit(1);
}

// The API ACKs immediately and processes in the background.
await sleep(1500);
console.log("processing window elapsed");
