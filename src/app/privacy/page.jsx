import Section from "@/components/layout/Section";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/privacy");
export default function Privacy() {
  return (
    <Section label="Privacy" title="What this build stores">
      <p>
        DIMIN serves pages, fonts and illustrations from the app itself. This build has no
        analytics or account system. File and manifest checks run locally. Neither file contents
        nor local filenames are sent to DIMIN. Drafts stay in this tab until sent or cleared.
      </p>
      <h2>Research questions</h2>
      <p>
        Sending a question sends the current text and selected public release IDs to DIMIN.
        Catalog mode uses rules. Ollama uses the owner’s local server. Claude receives the
        question and public evidence only when you turn off Local only and choose Claude.
        Provider policies apply to those requests. Keep sensitive information out of questions.
      </p>
      <p>
        The workspace keeps recent conversations in memory. Leaving the workspace or reloading
        clears them. DIMIN has no server-side transcript storage. The server limits requests
        using short-lived counters. On supported deployments it turns a platform-provided
        network address into a rotating identifier. The database stores that identifier and
        counts, without the address or question. Minute counters expire after one minute. A
        shared Claude allowance resets at midnight UTC. New traffic removes expired counters in
        batches.
      </p>
      <h2>Optional registry checks</h2>
      <p>
        Check registry sends the public catalog selection to DIMIN. When enabled, the server
        asks its configured network provider for a public commitment using the publisher address
        and release identifier. Local files and their computed digests stay in your browser.
      </p>
      <h2>Publisher links</h2>
      <p>
        The catalog uses the database index and labeled publisher snapshots. Publisher links
        open third-party sites with their own privacy policies.
      </p>
      <h2>Requests</h2>
      <p>
        Your browser sends standard HTTP requests for pages and assets. Search terms, filters
        and selected public releases appear in URLs and catalog requests. DIMIN’s operational
        logs record the request ID, service, response status and duration. Hosting services may
        separately retain access logs. Keep private information out of URLs.
      </p>
    </Section>
  );
}
