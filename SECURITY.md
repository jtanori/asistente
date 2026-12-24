# Security Policy

## Reporting a vulnerability

Please report security vulnerabilities **privately** through GitHub's private
vulnerability reporting:

<https://github.com/jtanori/asistente/security/advisories/new>

Do **not** open a public issue, discussion, or pull request for a security
report. Include as much detail as you can: affected component/path, impact,
reproduction steps or a proof of concept, and any suggested mitigation. Do not
include secrets, production credentials, or real customer data.

## Scope

This policy covers the source code in this repository and the Wasistant
production services deployed from `main` (API and dashboard). The following are
generally out of scope unless they directly affect this application:

- vulnerabilities in third-party services not controlled by this repository
  (Meta/WhatsApp Cloud API, LLM provider, Railway, GitHub);
- social engineering, physical attacks, or denial-of-service requiring
  excessive traffic;
- findings from automated scanners without a demonstrated impact.

## Supported versions

Security fixes are applied to `main` and the production deployment from `main`.
Older commits or historical release artifacts are not maintained.

## What to expect

- We aim to acknowledge reports within 5 business days.
- We will investigate, ask for clarification if needed, and coordinate a fix and
  disclosure timeline with the reporter.
- Please give us a reasonable opportunity to remediate before public
  disclosure.

## Good-faith research

Good-faith security research is welcome. Avoid privacy violations, data
destruction, service disruption, and testing against real customer accounts or
data. Use test tenants/synthetic data and stop as soon as you confirm a
vulnerability.

## Repository security features

This repository expects the following GitHub features to be enabled:
private vulnerability reporting, secret scanning (with push protection and
validity checks where available), Dependabot alerts and security updates,
CodeQL/code scanning, and a protected `main` ruleset. Operational details are
documented in `docs/operations/repository-security.md`.
