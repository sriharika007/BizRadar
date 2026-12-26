import type { Metadata } from "next";
import { Gate } from "@/components/account/gate";
import { Page } from "@/components/shared/page";
import { SpotList } from "@/components/spots/spot-list";

export const metadata: Metadata = { title: "Your spots", description: "The shop locations you are checking, side by side.", robots: { index: false } };

export default function HomePage() {
  return (
    <Page className="min-h-svh pt-(--bar) outline-none">
      <Gate>
        <SpotList />
      </Gate>
    </Page>
  );
}
