import Frame from "@/components/catalog/Frame";
import Tool from "@/components/catalog/Explorer";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/monitor");
export default function Page() {
  return (
    <Frame title={metadata.title} caption="Growth index / 01" guide="version">
      <Tool monitor />
    </Frame>
  );
}
