#!/usr/bin/env node
// Test Acceptance Recovery, Round 3 (2026-12-03, R868-5) — thin CLI over acceptance-ownership.mjs,
// for bash `run:` steps (deploy.sh, restore-baseline-alias.sh, verify-recovery-ownership.sh) to
// call instead of shelling out to `gh variable ...` (which GITHUB_TOKEN cannot write at all — see
// acceptance-ownership.mjs's header comment). Mirrors scripts/visual-authority/lease-cli.mjs.
//
// Usage:
//   node ownership-cli.mjs get              -> prints the current ownership record as one line of JSON
//   node ownership-cli.mjs get-diagnostic   -> prints {outcome, ownership?} distinguishing WHY a
//                                              trustworthy record couldn't be read (R868-8) —
//                                              used by the manual-recovery decision path only
//   node ownership-cli.mjs set '<json>'     -> replaces the ownership record wholesale
//   node ownership-cli.mjs clear            -> resets to the empty/released record
//
// Required env: GH_TOKEN, GITHUB_REPOSITORY (owner/repo)

import { getOwnership, getOwnershipDiagnostic, setOwnership, clearOwnership } from "./acceptance-ownership.mjs";

const token = requireEnv("GH_TOKEN");
const [owner, repo] = requireEnv("GITHUB_REPOSITORY").split("/");
const [, , command, arg] = process.argv;

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function fetchImpl(path, init = {}) {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "matchboard-test-acceptance",
      ...(init.headers ?? {}),
    },
  });
}

const ctx = { owner, repo, fetchImpl };

async function main() {
  if (command === "get") {
    console.log(JSON.stringify(await getOwnership(ctx)));
    return;
  }
  if (command === "get-diagnostic") {
    console.log(JSON.stringify(await getOwnershipDiagnostic(ctx)));
    return;
  }
  if (command === "set") {
    if (!arg) throw new Error("Usage: ownership-cli.mjs set '<json>'");
    await setOwnership(ctx, JSON.parse(arg));
    return;
  }
  if (command === "clear") {
    await clearOwnership(ctx);
    return;
  }
  throw new Error(`Usage: ownership-cli.mjs <get|get-diagnostic|set '<json>'|clear>, got "${command}"`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
