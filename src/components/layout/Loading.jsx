import { Mark } from "@/components/brand/Wordmark";
import { Skeleton } from "@/components/ui/Feedback";

export default function Loading() {
  return (
    <div className="content grid gap-5">
      <Mark />
      <Skeleton label="Loading DIMIN page" />
    </div>
  );
}
