import { useEffect, useState } from "react";

import { type TakenName, timeAgo } from "../lib/stats";
import { NETWORK } from "../site";
import { deployment } from "./network";
import { linkProps } from "./router";

interface Taken {
  names: TakenName[];
  /** Still catching up with the chain, so more names may be on their way. */
  behind: boolean;
}

/** Every name taken so far, from the site's function, read again every minute. */
function useTakenNames(): Taken | null | "unavailable" {
  const [taken, setTaken] = useState<Taken | null | "unavailable">(null);
  useEffect(() => {
    if (!deployment) return;
    let stopped = false;
    async function load() {
      try {
        const response = await fetch(`/api/taken?network=${NETWORK}`);
        const body = (await response.json()) as { live: boolean; behind?: boolean; names?: TakenName[] };
        if (!body.live || !body.names) throw new Error("no list");
        if (!stopped) setTaken({ names: body.names, behind: body.behind === true });
      } catch {
        // A list already showing stays.
        if (!stopped) setTaken((shown) => (shown && shown !== "unavailable" ? shown : "unavailable"));
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);
  return taken;
}

/** The time now (unix seconds), moving on every 30 seconds. */
function useNow(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000);
    return () => window.clearInterval(clock);
  }, []);
  return now;
}

/** Keeps search engines from listing the page, and names it in the browser's tab, while it's open. */
function useUnlisted(title: string) {
  useEffect(() => {
    const robots = Object.assign(document.createElement("meta"), { name: "robots", content: "noindex" });
    document.head.append(robots);
    const before = document.title;
    document.title = title;
    return () => {
      robots.remove();
      document.title = before;
    };
  }, [title]);
}

const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "21 names so far: 16 bought and 5 given." */
export function takenSummary(names: TakenName[]): string {
  const given = names.filter((n) => n.given).length;
  const total = `${names.length.toLocaleString("en")} ${names.length === 1 ? "name" : "names"} so far`;
  if (given === 0) return `${total}${names.length === 1 ? ", bought." : ", all bought."}`;
  if (given === names.length) return `${total}${names.length === 1 ? ", given." : ", all given."}`;
  return `${total}: ${(names.length - given).toLocaleString("en")} bought and ${given.toLocaleString("en")} given.`;
}

/**
 * app.pdai.domains/taken: every .pdai name taken so far and when, newest first. Not in the menu, and
 * not for search engines, though anyone with the link can open it: it's all on the chain anyway.
 */
export function TakenPage() {
  useUnlisted("Taken names | pDAI Name Service");
  const taken = useTakenNames();
  const now = useNow();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="taken">
      <h1>Taken names</h1>
      {!deployment ? (
        <p className="card name-page__note">
          This list reads the .pdai registry on PulseChain, so it fills in once the contracts are deployed.
        </p>
      ) : taken === null ? (
        <p className="name-page__loading">Looking…</p>
      ) : taken === "unavailable" ? (
        <p className="card name-page__note">Couldn&rsquo;t load the names just now. Try again in a moment.</p>
      ) : (
        <>
          <p className="taken__summary">
            {taken.names.length
              ? `${takenSummary(taken.names)} Newest first${zone ? `, with times in your time zone, ${zone.replace(/_/g, " ")}` : ""}.`
              : "No names taken yet."}
          </p>
          {taken.behind ? (
            <p className="taken__behind">Still catching up with PulseChain, so more names may show in a minute.</p>
          ) : null}
          {taken.names.length ? (
            <div className="card taken__card">
              <table className="taken__table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Taken</th>
                  </tr>
                </thead>
                <tbody>
                  {taken.names.map((n) => (
                    <tr key={n.label}>
                      <th scope="row">
                        <a className="taken__name" {...linkProps({ page: "name", label: n.label })}>
                          {n.label}
                          <span className="grad-text">.pdai</span>
                        </a>
                        {n.given ? (
                          <span className="taken__given" title="Given to its owner, not bought">
                            Given
                          </span>
                        ) : null}
                      </th>
                      <td>
                        <time dateTime={new Date(n.at * 1000).toISOString()}>{when.format(n.at * 1000)}</time>
                        <span className="taken__ago"> · {timeAgo(n.at, now)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
