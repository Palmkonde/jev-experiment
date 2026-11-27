# 01: Share the Jev request and its error handling

Status: ready-for-agent

**What to build:** A prefactor with no change in behavior. The Jev parser today does its own POST to Jev, its own timeout, and its own error messages (no key, network error, timeout, non-2xx status with the request id, a body that is not JSON). Move that into one shared helper in the Jev module that takes a request body and the API key and returns the parsed response. The Jev parser keeps only building its request and mapping the answers. Ticket 02 adds the relatedness call on top of the same helper, so neither call copies the other's error handling.

Spec: `docs/issues/relatedness/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

- [ ] One helper in the Jev module sends a request to Jev and owns the endpoint, the timeout, the no-key check and every error message the Jev parser throws today, word for word.
- [ ] The Jev parser uses the helper, and its result (`answers` and `raw`) is unchanged.
- [ ] The search module and its result contract do not change.
- [ ] Every existing test passes unchanged, including the no-key case and, with `TYPESAFE_API_KEY` exported, the live Jev parser cases.
