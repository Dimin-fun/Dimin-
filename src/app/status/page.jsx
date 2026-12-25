import DatabaseStatus from "@/components/monitor/DatabaseStatus";
import Link from "next/link";
import Section from "@/components/layout/Section";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/status");
export default function Status() {
  return (
    <Section
      label="Status"
      title="Available in this build"
      href="/api/health"
      action="Check server response"
    >
      <p>
        The model monitor, library, comparisons, local file checks, the research workspace and
        server health check are available. The check only confirms that the app can answer a
        request.
      </p>
      <h2>Catalog database</h2>
      <DatabaseStatus />
      <h2>Optional services</h2>
      <p>
        Check a public manifest in the <Link href="/library">model library</Link>, or see which
        providers are available in <Link href="/workspace">workspace settings</Link>. Registry
        access is off by default. Automatic catalog imports are unavailable.
      </p>
    </Section>
  );
}
