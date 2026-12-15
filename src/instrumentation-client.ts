import { config } from "zod/v4/core";

// Run before client schemas initialize. Even a caught Function() probe
// generates a violation under the production nonce-based script policy.
config({ jitless: true });
