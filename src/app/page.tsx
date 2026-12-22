import { NaijaPulseDashboard } from "@/components/NaijaPulseDashboard";
import { buildPulseSnapshot } from "@/lib/live-feeds";
import { ProvidersWrapper } from "@/contexts/ProvidersWrapper";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialSnapshot = await buildPulseSnapshot();
  return (
    <ProvidersWrapper initialSnapshot={initialSnapshot}>
      <NaijaPulseDashboard initialSnapshot={initialSnapshot} />
    </ProvidersWrapper>
  );
}
