import { notFound } from "next/navigation";
import Frame from "@/components/catalog/Frame";
import Release from "@/components/catalog/Release";
import { modelId } from "@/server/catalog/params";
import { pageMetadata } from "@/server/site";
export async function generateMetadata({ params, searchParams }: PageProps<"/library/[id]">) {
  const { id } = await params;
  if (!modelId.safeParse(id).success) notFound();
  return pageMetadata("/library", id, await searchParams);
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!modelId.safeParse(id).success) notFound();
  return (
    <Frame title="Release details" guide="version" caption="Library / Evidence">
      <Release id={id} />
    </Frame>
  );
}
