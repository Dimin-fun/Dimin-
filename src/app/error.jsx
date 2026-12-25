"use client";
import { ErrorState } from "@/components/ui/Feedback";
/** @param {{retry:()=> void}} props */
export default function PageError({ retry }) {
  return (
    <div className="content">
      <ErrorState message="DIMIN couldn’t load this page." retry={retry} />
    </div>
  );
}
