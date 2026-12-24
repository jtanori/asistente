#!/usr/bin/env node
/**
 * Self-test for .github/workflows/pr-scope.yml.
 *
 * The scope workflow is the only thing standing between "PR opened" and "PR
 * without a linked issue or scope contract", and a silent bug in it fails
 * open (or, worse, fails every PR). It is JavaScript embedded in YAML, so no
 * linter looks at it. This harness extracts the inline script and runs it
 * against fixtures with a mocked `context` and `core`.
 *
 * Regression it was written for: the regexes once contained doubled
 * backslashes (`\\b`), which made every PR fail with "no linked issue".
 *
 *   node scripts/pr-scope-selftest.mjs
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const WORKFLOW = ".github/workflows/pr-scope.yml";

function extractScript(yamlText) {
  const lines = yamlText.split("\n");
  const start = lines.findIndex((l) => /^\s*script:\s*\|\s*$/.test(l));
  if (start === -1) throw new Error("pr-scope.yml: no 'script: |' block found");
  const baseIndent = lines[start].match(/^(\s*)/)[1].length;
  const body = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "") {
      body.push("");
      continue;
    }
    const indent = line.match(/^(\s*)/)[1].length;
    if (indent <= baseIndent) break;
    body.push(line.slice(baseIndent + 2));
  }
  const script = body.join("\n").trim();
  if (!script.includes("setFailed")) {
    throw new Error("pr-scope.yml: extracted script looks wrong (no setFailed)");
  }
  return script;
}

function run(script, body, { author = "jtanori", headRef = "feat/test" } = {}) {
  let failure = null;
  const context = {
    context: {
      payload: {
        pull_request: {
          body,
          user: { login: author },
          head: { ref: headRef },
        },
      },
    },
    core: { setFailed: (message) => { failure = message; } },
  };
  vm.createContext(context);
  vm.runInContext(script, context, { timeout: 2000 });
  return failure;
}

const contract = {
  good: `Closes #4

## Issue acceptance criteria
- [ ] gate exists

## In scope
- scripts/verify.sh

## Scope amendments
None

## Out of scope / deferred
- none

## Verification
- [ ] pnpm verify

## Adversarial review
- [ ] scope checked

## Review rounds
- CodeRabbit: pending
- Review rounds: 0/2`,
};

contract.noLinkedIssue = contract.good.replace("Closes #4", "Refs nothing");
contract.linkOnly = "Closes #4";
contract.fencedTemplate = `Closes #4
\`\`\`
## Issue acceptance criteria
## In scope
## Scope amendments
## Out of scope / deferred
## Verification
## Review rounds
\`\`\`
## Adversarial review`;
contract.issueUrl = contract.good.replace(
  "Closes #4",
  "Closes https://github.com/jtanori/asistente/issues/4",
);

const cases = {
  good: { body: contract.good, expected: true },
  issueUrl: { body: contract.issueUrl, expected: true },
  noLinkedIssue: { body: contract.noLinkedIssue, expected: false },
  linkOnly: { body: contract.linkOnly, expected: false },
  fencedTemplate: { body: contract.fencedTemplate, expected: false },
  dependabot: {
    body: "Bumps zod from 3.23.8 to 4.6.7.",
    author: "dependabot[bot]",
    headRef: "dependabot/npm_and_yarn/zod-4.6.7",
    expected: true,
  },
  dependabotWrongRef: {
    body: "Bumps zod from 3.23.8 to 4.6.7.",
    author: "dependabot[bot]",
    headRef: "feat/zod",
    expected: false,
  },
  spoofedDependabotBranch: {
    body: "Bumps zod from 3.23.8 to 4.6.7.",
    author: "jtanori",
    headRef: "dependabot/npm_and_yarn/zod-4.6.7",
    expected: false,
  },
};

const script = extractScript(readFileSync(WORKFLOW, "utf8"));
let failures = 0;

for (const [name, { body, author, headRef, expected }] of Object.entries(cases)) {
  const failure = run(script, body, { author, headRef });
  const passed = expected ? failure === null : failure !== null;
  if (passed) {
    console.log(`  ✓ pr-scope: ${name} ${expected ? "passes" : "fails"} as expected`);
  } else {
    failures += 1;
    console.error(
      `  ✗ pr-scope: ${name} expected ${expected ? "pass" : "fail"}, got ` +
        (failure === null ? "pass" : `fail: ${failure}`),
    );
  }
}

if (failures > 0) {
  console.error(`pr-scope-selftest: ${failures} failure(s)`);
  process.exit(1);
}
console.log("pr-scope-selftest OK");
