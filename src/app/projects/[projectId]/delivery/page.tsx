import DeliveryUI from "./ui";
export default async function DeliveryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <DeliveryUI projectId={projectId} />;
}
