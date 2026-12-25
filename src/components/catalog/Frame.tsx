import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Feedback";
import s from "./Catalog.module.css";
export function Loading() {
  return (
    <div className={s.stack}>
      <Skeleton label="Loading catalog" />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
export default function Frame({
  title,
  caption,
  guide,
  children,
}: {
  title: string;
  caption: string;
  guide: string;
  children: ReactNode;
}) {
  return (
    <div className={s.page}>
      <div className={s.heading}>
        <div>
          <p className="eyebrow">{caption}</p>
          <h1>{title}</h1>
        </div>
        <Link className={"action secondary " + s.guide} href={"/docs#" + guide}>
          <Icon name="guide" size={17} />
          Read the guide
        </Link>
      </div>
      <noscript>Enable JavaScript to use these interactive tools.</noscript>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </div>
  );
}
