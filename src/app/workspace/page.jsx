import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Feedback";
import { workspaceDefault } from "@/server/ai/providers";
import Desk from "@/components/workspace/Desk";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/workspace");
export default function Workspace() {
  return (
    <Suspense fallback={<Skeleton label="Preparing workspace" />}>
      <Desk initialEngine={workspaceDefault()} />
    </Suspense>
  );
}
