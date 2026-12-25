import Frame from "@/components/catalog/Frame";
import Tool from "@/components/catalog/Explorer";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/library");
export default function Page() {
  return (
    <Frame title={metadata.title} caption="Release catalog / 02" guide="source">
      <Tool />
    </Frame>
  );
}
