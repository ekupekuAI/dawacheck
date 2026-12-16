// Creates DawaCheck's memory bank in Hindsight, or updates its settings.
//
// Usage:  node --env-file=.env scripts/init-bank.mjs

import { setUpBank } from '../lib/hindsight.mjs';

const result = await setUpBank();
console.log(`Memory bank ready: ${result.bank_id ?? process.env.HINDSIGHT_BANK_ID}`);
