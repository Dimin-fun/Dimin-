import Link from "next/link";
import { Mark } from "@/components/brand/Wordmark";
import { SectionHeading } from "@/components/ui/Feedback";
import BrandGuide from "@/components/brand/BrandGuide";
import s from "@/components/brand/Guide.module.css";

import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/docs/brand");
export default function Brand() {
  return (
    <article className={s.guide}>
      <SectionHeading
        label={
          <>
            <Mark small />
            <Link href="/docs">Docs</Link> / Identity
          </>
        }
        title="Brand guide"
        level={1}
      />
      <BrandGuide />
    </article>
  );
}
