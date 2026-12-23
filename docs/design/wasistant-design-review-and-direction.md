# Wasistant — Design review & redesign direction

> Documento de planeación: captura de la revisión de diseño del operador/agente
> de diseño (sin implementar todavía). Las imágenes de referencia adjuntas en la
> conversación (Linear, Airbnb, dashboard de propiedades) no se versionan aquí.

## 1. First, let's understand the product

Wasistant isn't simply a WhatsApp chatbot management dashboard.

It's a tool that lets a business have a helpful, bilingual assistant available
around the clock, answering questions, guiding customers toward the right
products or services, capturing leads, and helping convert conversations into
sales.

The operator should feel that Wasistant is taking care of the business, not
that they're operating complicated automation software.

This distinction should drive every design decision.

**The central design principle:**

> Make running an intelligent WhatsApp assistant feel as effortless as running
> a small, well-organized business.

## 2. Review of the current designs

**Screen 1 — Conversations**

Good foundation

- Three-column structure is appropriate.
- Conversation ownership and handoff are visible.
- Customer context is available without leaving the conversation.
- The interface feels too much like an administrative CRM.

**Screen 2 — Configuration**

Needs more work

- The section-based configuration is understandable.
- The interface has too many navigation elements competing for attention.
- The form feels technical rather than approachable.
- The user is expected to understand configuration concepts instead of being
  guided through outcomes.

### What I would change

| Current approach | Recommended approach |
| --- | --- |
| Dashboard-first | Business-first |
| Technical configuration | Guided setup |
| Navigation-heavy | Contextual navigation |
| Metrics as numbers | Metrics with meaning |
| Manual configuration | Smart defaults |
| Handoff as a status | Handoff as an assisted workflow |
| AI as a system feature | AI as a business assistant |

## 3. The visual direction

I would choose an aesthetic I call **Warm Precision**.

Not overly minimalist to the point of feeling empty, not colorful to the point
of feeling playful or childish.

### Design characteristics

- Generous whitespace.
- Warm, almost-white backgrounds.
- Beautiful typography and restrained font weights.
- Soft borders instead of heavy shadows.
- Rounded corners, but not excessively rounded.
- Small, meaningful color accents.
- Clear visual hierarchy.
- Delightful micro-interactions.
- Helpful contextual explanations.

### Proposed color system

I would preserve Wasistant's recognizable crimson identity, but refine its
application.

| Token | Value |
| --- | --- |
| Crimson | `#C8103E` |
| Canvas | `#F8F7F5` |
| Surface | `#FFFFFF` |
| Ink | `#22252B` |
| Muted | `#737780` |

Use crimson for primary actions and selected states, not every icon, heading,
or navigation element.

Green should communicate healthy connections and successful operation. Amber
should communicate attention required. Red should communicate actual errors.

## 4. Reconsider the application structure

This is probably the most important architectural design decision.

Currently, the application separates Conversations, Clients, and Assistant. I
would evolve that into a more coherent product structure.

```
Wasistant
Connected

YOUR BUSINESS WORKSPACE

WORKSPACE
  Overview
  Inbox
  Customers
  Insights

YOUR ASSISTANT
  Assistant   (Active)
  Knowledge
  Behavior & languages
  Automations

BUSINESS
  Business profile
  Integrations
  Settings

Operator
Wasistant workspace
```

This creates three mental models:

1. **My customers:** Inbox, Customers, Insights.
2. **My assistant:** Knowledge, Behavior, Automations.
3. **My business:** Profile, Integrations, Settings.

The user doesn't need to understand the underlying AI architecture.

## 5. Redesign the conversations experience

This should be one of the strongest screens in the application because it's
where the business owner spends much of their time.

Your existing three-column structure is actually a good choice. I would
preserve it but significantly refine each column.

### Left column — Inbox

Instead of a generic conversation list:

- All conversations.
- Needs attention.
- Waiting for customer.
- Handed to me.
- Resolved.

Each conversation should display:

- Customer name.
- Short message preview.
- Last activity.
- Clear status.
- Unread indicator.
- Language indicator when useful.

Avoid displaying too many labels simultaneously.

### Center column — Conversation

This should be the visual focus.

The header should show:

- Customer name and phone.
- Current conversation status.
- Assistant or human ownership.
- One prominent action depending on the situation.

When an operator takes a handoff, the interface should transition naturally
into human mode.

The message composer should then become available without requiring the
operator to understand permissions or technical states.

### Right column — Customer context

Keep this, but make it more useful.

Organize information into:

- Customer details.
- Captured information.
- Current intent.
- Conversation history.
- Internal notes.

For example, Camila's context could show:

```
CM
Camila Mendoza
Returning customer · Spanish
Qualified

Current request
Wants to change her tour reservation.

Reservation details
- Service: Cenotes & Lagoon
- Date: December 26
- Guests: 6
- Requested time: 10:30 AM

Next suggested action

Assistant suggestion
Check availability for six guests at 10:30 AM before confirming the change.
```

The important distinction: the assistant should suggest actions, not pretend
that a booking or availability check has happened.

## 6. Redesign the assistant configuration experience

This is where I would make the biggest change.

The existing screen is a conventional settings form. But a business owner
shouldn't feel like they're configuring software.

They should feel like they're teaching someone how to represent their business.

Instead of seven configuration sections presented as a technical checklist,
create a guided experience with clear milestones.

### Proposed setup journey

1. **Meet your assistant**
   - Name, business identity, and introduction.
   - *"Let's get to know your business."*
2. **Teach it about your business**
   - Upload documents, add FAQs, services, products, pricing, and policies.
   - *"Give your assistant the information it needs to help customers."*
3. **Choose how it communicates**
   - Personality, tone, Spanish/English, and response behavior.
   - *"Let's make sure it sounds like your business."*
4. **Choose what it can do**
   - Capture leads, recommend services, answer questions, and escalate conversations.
   - *"Decide how your assistant helps you sell."*
5. **Connect WhatsApp**
   - Connect the business number and verify the integration.
6. **Try a conversation**
   - Test realistic customer questions in both languages.
   - *"See how your assistant handles real situations."*
7. **Go live**
   - Review the setup, activate the assistant, and start receiving conversations.

### The actual configuration interface

I'd use a hybrid approach:

- Guided onboarding for initial setup.
- A persistent configuration workspace for later adjustments.
- Autosaved drafts.
- Explicit publishing when changes affect the live assistant.
- Clear previews of how the assistant will respond.

I would also remove technical labels such as `schemaVersion: 1` from the normal
business-owner experience. That belongs in developer diagnostics.

## 7. Introduce an assistant preview

This is something I consider essential.

When configuring the assistant, the operator should be able to see how the
changes affect actual conversations.

Imagine changing the assistant's personality from professional to friendly.

The preview immediately changes the way it greets a customer.

Imagine disabling English.

The preview demonstrates that the assistant now responds in Spanish.

This creates confidence and reduces configuration mistakes.

## 8. Introduce a proper home screen

The current designs jump directly into operational screens.

I would introduce an Overview that communicates three things immediately:

1. Is my assistant working?
2. Is it helping my business?
3. Is there anything I need to do?

Potential structure:

```
Good evening! Your assistant is taking care of things.

Conversations today   48    +18% this week
Leads captured         12    This week
Handled automatically  86%   Of conversations
Needs your attention   2     Handoffs waiting
```

Illustrative figures, not actual Wasistant analytics.

Below that:

- Conversations requiring attention.
- Recent leads.
- Assistant performance.
- Suggestions to improve the assistant.

I would avoid turning the home screen into an analytics dashboard. The purpose
is to help the owner understand what's happening and what deserves attention.

## 9. What makes the experience feel like Airbnb?

It's not just rounded corners or beautiful typography.

It's the way the product communicates.

Here are the principles I would adopt:

| Principle | Application in Wasistant |
| --- | --- |
| Progressive disclosure | Only show advanced settings when needed. |
| Smart defaults | Configure sensible behavior automatically. |
| Contextual guidance | Explain decisions where they happen. |
| Visual confirmation | Show exactly what will happen before publishing. |
| Friendly language | Avoid technical terminology. |
| Consistent interaction | Similar actions behave similarly everywhere. |
| Clear recovery | Make mistakes reversible whenever possible. |
| Human reassurance | Always make it clear when the assistant needs help. |

One important detail: never make the business owner wonder whether the
assistant is actually working.

The application should always communicate connection health, publishing status,
and outstanding issues.

## 10. My recommended redesign priorities

I wouldn't redesign everything simultaneously. I'd establish a coherent design
system and then work through the application.

| Priority | Screen | Objective |
| --- | --- | --- |
| P0 | Application shell | Establish the visual language and navigation. |
| P0 | Overview | Make business performance immediately understandable. |
| P0 | Inbox | Make human intervention effortless. |
| P1 | Assistant setup | Replace technical configuration with guided onboarding. |
| P1 | Knowledge | Make teaching the assistant intuitive. |
| P1 | Assistant preview | Build confidence before publishing. |
| P2 | Customers | Provide useful customer context and history. |
| P2 | Insights | Make performance actionable. |
| P2 | Automations | Expose more advanced capabilities progressively. |

## My final recommendation

I would build Wasistant around a very simple promise:

**Your business, always ready to help.**

The interface should feel like a polished business companion rather than an AI
control panel.

And I would be particularly careful about one thing: don't overcomplicate the
product in an attempt to make it powerful. The power should be in the
assistant's capabilities, not in the complexity of the interface.

## 11. One important product decision before we redesign further

There are two different directions we could take for the overall application
experience.

My recommendation

**A. Airbnb-inspired business companion**

- Warm, welcoming and highly polished.
- Guided interactions throughout.
- Minimal visible technical complexity.
- Business-first experience.
- Advanced functionality appears when needed.

**B. Linear-inspired professional workspace**

- More compact and information-dense.
- Strong keyboard and workflow orientation.
- More visible controls and configuration.
- Better suited to operators managing many conversations.

**I'd choose A, with some of B's efficiency in the inbox.**

That combination would give Wasistant its own personality: approachable enough
for a restaurant owner, powerful enough for a hotel operator, and professional
enough for a growing business.

The next step I'd recommend is establishing the complete Wasistant design
system and redesigning the application shell, Overview, Inbox, and Assistant
workspace as one consistent product experience.

> Why later? Because right now we are going to test the whole thing in
> production.
