import Frame from "@/components/catalog/Frame";
import Tool from "@/components/verification/Verifier";
import { pageMetadata } from "@/server/site";
export const metadata = pageMetadata("/verify");
export default function Page() {
  return (
    <Frame title={metadata.title} caption="Local integrity / 03" guide="file">
      <Tool />
    </Frame>
  );
}
