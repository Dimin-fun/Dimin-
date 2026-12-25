"use client";
import { useEffect, useState } from "react";
import { useCatalog } from "@/hooks/useCatalog";
import type { Listing } from "@/shared/explorer";
import Icon from "../ui/Icon";
import { StatusIndicator } from "../ui/Feedback";
import DatabaseStatus from "./DatabaseStatus";
import s from "../landing/Overview.module.css";

export default function IndexPreview() {
  // A direct fragment can arrive before streamed HTML has a scroll target.
  useEffect(() => {
    if (location.hash !== "#monitor") return;
    const section = document.getElementById("monitor");
    if (section && section.getBoundingClientRect().top >= innerHeight) {
      section.scrollIntoView({ behavior: "instant" });
    }
  }, []);
  const [ready, setReady] = useState(false);
  const { value, message } = useCatalog<Listing>(
    ready ? "/api/monitor?source=auto&limit=1" : "",
  );
  const stats = value?.data.stats;
  const sync = stats?.lastIndex;
  return (
    <div className={s.instrument}>
      <div className={s.strip}>
        <h3>
          <Icon name="pulse" /> Model information
        </h3>
        <StatusIndicator>
          {message
            ? "Index unavailable"
            : stats
              ? stats.revisions
                ? "Database index"
                : "Index empty"
              : "Feed disconnected"}
        </StatusIndicator>
      </div>
      <dl>
        {Object.entries({
          "Indexed models": stats?.models,
          "Available revisions": stats?.revisions,
          "Verified files": stats?.matched,
          "Latest synchronization": sync
            ? new Date(sync).toISOString().slice(0, 10)
            : "No sync yet",
        }).map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {n ?? (
                <>
                  <span aria-hidden="true">—</span>
                  <span className="sr-only">Unavailable</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p>
        {stats
          ? "The last synchronization is the latest revision written to the index, in UTC."
          : "Open the monitor for release history and verification counts."}{" "}
        Publisher snapshots are separate from the index.
      </p>
      <DatabaseStatus onAccess={setReady} />
    </div>
  );
}
