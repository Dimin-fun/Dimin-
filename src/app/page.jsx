import { Hero, Roots, Monitor, Closing } from "@/components/landing/Chapters";
import Growth from "@/components/landing/Growth";
import Collection from "@/components/landing/Collection";
import WorkspacePreview from "@/components/landing/WorkspacePreview";
import { Verification, Technology, Roadmap } from "@/components/landing/Research";
import s from "@/components/landing/Overview.module.css";

import { pageMetadata } from "@/server/site";
export const metadata = {
  ...pageMetadata("/"),
  title: { absolute: "DIMIN — AI model explorer" },
};
export default function Home() {
  return (
    <div className={s.story} id="top">
      <Hero />
      <Roots />
      <Growth />
      <Monitor />
      <Collection />
      <WorkspacePreview />
      <Verification />
      <Technology />
      <Roadmap />
      <Closing />
    </div>
  );
}
