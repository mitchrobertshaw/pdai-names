// GET /api/taken?network=mainnet|testnet: every .pdai name taken so far and when, newest first, for
// the app's unlisted list of them (app.pdai.domains/taken).

import { current, networkOf, reply } from "../lib/registry";
import { takenNames } from "../../src/lib/stats";

export default async (request: Request): Promise<Response> => {
  const now = await current(networkOf(request));
  if (!now) return reply({ live: false }, 300);
  // `behind`: still catching up with the chain, so more names may be on their way.
  return reply(
    { live: true, behind: now.behind, names: takenNames(now.state, Math.floor(Date.now() / 1000)) },
    now.behind || now.stale ? 10 : 60,
  );
};

export const config = { path: "/api/taken" };
