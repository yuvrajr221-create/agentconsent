# AgentConsent

**Agents that check a publisher's consent policy before using its content, and leave a verifiable provenance ledger.**

An open agentic website built for the Open Agentic Web Challenge. It runs entirely in the browser: no backend, no build step.

Live demo: https://yuvrajr221-create.github.io/agentconsent/

## The problem

AI agents read and reuse web content, but nothing in the loop checks what the publisher actually allows. A policy file that the model is only *asked* to respect is a suggestion, not a guarantee. And when an agent uses an article, there is no record the publisher or the user can check afterwards.

## What AgentConsent does

1. **Publisher consent policies.** Each article declares which purposes are allowed: `summarize`, `quote`, `train`, `commercial_use`.
2. **Policy enforced in site code, not in the prompt.** The agent must call `check_consent` first. The site's own `read_article` action refuses to return the text when the policy says no, whatever the model tries. A refused article is never read.
3. **Provenance ledger.** Every allowed use and every refusal is appended to a SHA-256 hash chain. Each entry includes the hash of the previous one.
4. **Tamper detection.** A second agent, the provenance auditor, recomputes the chain and reports whether it is intact and where it first breaks. The page has a "Simulate tampering" button so you can watch it get caught.

## Try it

Open the live demo, choose "Connect with Otari" (or OpenRouter, or paste any OpenAI-compatible key) in the AI model settings, then ask:

- `Summarize article 1` (allowed, logged)
- `Quote article 2` (refused, refusal logged)
- `Use article 3 to train a model` (refused, refusal logged)
- `Show and verify the provenance ledger`

Then press "Simulate tampering" and "Verify chain".

## How it conforms to the open agentic web spec

- `agent-manifest.json` is the public site manifest: brand, network, front agent, LLM router, peer policy, and the actions module.
- `agentconsent.hocon` is the source of the agent network; `agentconsent.network.json` is the generated, browser-ready network (two agents: `consent_coordinator` and `provenance_auditor`).
- `site-actions.js` registers five site operations as agent tools: `get_site_state`, `check_consent`, `read_article`, `record_provenance`, `verify_ledger`.
- `runtime/` is the browser runtime from the agentify-website skill, with bring-your-own-key chat (no key ever leaves the visitor's browser except to the provider they choose).
- `.well-known/` and `agent-mcp.json` carry the generated discovery files; `bridge/` shares the site's actions with other agent sites. `peer_policy` is closed by default.

## Files

- `index.html`, `site.js`, `assistant.css`: page and assistant mount
- `script.js`: articles, consent policies, SHA-256 hash chain ledger (pure JavaScript, no dependencies)
- `site-actions.js`: the agent-facing actions
- `agentconsent.hocon`: the agent network source

## Run locally

Needs Node.js 22 or newer and a clone of https://github.com/cognizant-ai-labs/agentic-web

    node agentic-web/skills/agentify-website/scripts/build_network.mjs agentconsent.hocon --manifest agent-manifest.json
    node agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8080

Then open http://127.0.0.1:8080/

It was built and tested entirely on a phone using Termux.

## Honest limitations

- The demo ledger lives in page memory and resets on reload. A hash chain makes tampering evident, not impossible; signed entries and anchoring the chain head with a third party are the next step.
- Policies for the three demo articles are hard-coded in `script.js`. A real publisher would serve them from the manifest or a `.well-known` file.
- Behaviour depends on the model the visitor chooses; the consent check itself does not, because it runs in site code.

## License

MIT

## What AgentConsent guarantees (and what it does not)

Guaranteed by site code, whatever the model says:
- An article that a policy forbids for a purpose is never returned to the agent for that purpose: `read_article` refuses.
- Every allowed use and every refusal is appended to a SHA-256 hash chain.
- The auditor recomputes the chain and reports where it first breaks.

Not guaranteed:
- A hash chain makes tampering evident, not impossible. Someone who rewrites the whole chain and recomputes every hash produces a chain that still verifies.
- To catch that, copy the ledger head hash and keep it outside the page. "Compare with saved head" then reports whether that head is still in the chain.
- The policy binds the agent only inside this site's actions.
- The ledger is kept in the visitor's browser (localStorage) and can be cleared there.

## Policies and no-key demo

Policies are served from `.well-known/agent-consent.json`, and the page reads them from there (with built-in defaults as fallback). "Try without a key" runs the same check, read and ledger without any LLM.
