"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { areaIds, areas, type AreaId } from "@/data/areas";
import { businessIds, businesses, type BusinessId } from "@/data/business";
import { startSpot } from "@/lib/spots";

/** Two answers are enough to begin. The exact shop is picked on the map. */
export function NewSpot() {
  const router = useRouter();
  const [business, setBusiness] = useState<BusinessId>("tiffin");
  const [area, setArea] = useState<AreaId>("narapally");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function begin() {
    setBusy(true);
    setError(null);
    try {
      await startSpot(business, area);
      router.push("/check/");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-7">
      <Choice label="What do you want to open?" value={business} onChange={setBusiness} options={businessIds.map((id) => ({ value: id, label: businesses[id].name, icon: businesses[id].icon }))} />
      <div className="max-w-md">
        <Choice look="bar" label="Where do you want to start looking?" value={area} onChange={setArea} options={areaIds.map((id) => ({ value: id, label: areas[id].name }))} />
        <p className="mt-2.5 small text-muted">You can move the pin to any street on the map.</p>
      </div>
      <p role="alert" className="text-alert empty:hidden">
        {error}
      </p>
      <Button size="lg" disabled={busy} onClick={() => void begin()}>
        {busy ? "Opening the map" : "Open the map"}
      </Button>
    </div>
  );
}
