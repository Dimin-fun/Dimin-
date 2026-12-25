import GuideAnchor from "./GuideAnchor";
import { Mark } from "@/components/brand/Wordmark";
import Link from "next/link";
import Section from "@/components/layout/Section";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/docs");

export default function Docs() {
  return (
    <Section
      title="Reading a model release"
      label={
        <>
          <Mark small />
          Docs
        </>
      }
    >
      <GuideAnchor />
      <p>
        Provenance is the evidence that connects a file to a particular release. Start with
        three questions.
      </p>
      <h2 id="source">Source · Who published it?</h2>
      <p>
        Look for the publisher’s own repository and model card. Record the source URL, the
        publisher and the license. A similar name alone cannot establish a relationship between
        models.
      </p>
      <h2 id="version">Version · Which release?</h2>
      <p>
        Use a fixed revision ID. A branch such as “main” can point to different releases over
        time. When comparing two revisions, check their file lists and license terms separately.
      </p>
      <h2 id="file">File · Do the bytes match?</h2>
      <p>
        Find the exact path in that revision. Compare its publisher-provided SHA-256 checksum
        with the checksum of your local copy. A match tells you the bytes agree with the
        reference. It cannot establish the publisher’s identity, file safety or permission to
        use it.
      </p>
      <p>
        Open a release in the <Link href="/library">library</Link> and choose Verify file, or{" "}
        <Link href="/verify">calculate a digest locally</Link>. A manifest can supply a
        reference only if you trust its origin. Publisher snapshots cover one selected file
        each. The monitor treats source observations over 24 hours old as stale.
      </p>
      <h2>Brand reference</h2>
      <p>
        <Link href="/docs/brand">Colours, typography and original logos</Link>
      </p>
    </Section>
  );
}
