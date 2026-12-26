"use client";

import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { LONGEST_SIGN, shopColours, shopSizes, squareFeet, type ShopColour, type ShopSize } from "@/data/shop";
import { num } from "@/lib/format";
import type { ShopLook } from "@/lib/plan/types";
import { cn } from "@/lib/utils";
import { WorldCard } from "./cards";

const sizes = (Object.keys(shopSizes) as ShopSize[]).map((value) => ({ value, label: shopSizes[value].label }));

interface PlaceShopProps {
  look: ShopLook;
  onLook: (change: Partial<ShopLook>) => void;
  /** Turns the shop by this many degrees. */
  onTurn: (by: number) => void;
  /** A shop in a wall looks out of it, so it cannot be turned. */
  inWall: boolean;
  /** What this spot scores. */
  score: number | null;
  touch: boolean;
  onSave: () => void;
  onCancel: () => void;
}

/** Everything about the shop that is being placed. The town shows every change at once. */
export function PlaceShop({ look, onLook, onTurn, inWall, score, touch, onSave, onCancel }: PlaceShopProps) {
  return (
    <WorldCard title="Place your shop" mark="shop" onClose={onCancel} className="short:pb-0">
      <p className="small text-muted short:hidden">{touch ? "Tap" : "Click"} the ground or any wall to move it there.</p>
      <div className="mt-3 grid gap-3">
        <Choice label="Size" hideLabel look="bar" options={sizes} value={look.size} onChange={(size) => onLook({ size })} />
        <div className="flex items-center justify-between gap-3">
          <fieldset className="flex">
            <legend className="sr-only">Colour</legend>
            {(Object.keys(shopColours) as ShopColour[]).map((colour) => (
              <label key={colour} title={shopColours[colour].label} className="grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-ink">
                <input type="radio" name="shop-colour" className="sr-only" checked={look.colour === colour} onChange={() => onLook({ colour })} />
                <span
                  aria-hidden
                  style={{ background: shopColours[colour].paint }}
                  className={cn("grid size-8 place-items-center rounded-full text-paper ring-ink ring-offset-2 ring-offset-paper", look.colour === colour && "ring-2")}
                />
                <span className="sr-only">{shopColours[colour].label}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex gap-1.5">
            <TurnButton icon="turnLeft" label="Turn left" disabled={inWall} onClick={() => onTurn(-15)} />
            <TurnButton icon="turnRight" label="Turn right" disabled={inWall} onClick={() => onTurn(15)} />
          </div>
        </div>
        <TextField label="Name on the board" placeholder="Your shop" maxLength={LONGEST_SIGN} value={look.sign} onChange={(e) => onLook({ sign: e.target.value })} className="[&_label]:pb-1 [&_label]:text-base" />
      </div>
      <div className="mt-4 flex items-center gap-3 bg-paper short:sticky short:bottom-0 short:-mx-4 short:mt-3 short:border-t short:border-line short:px-4 short:py-2.5">
        <Button tone="marigold" size="sm" className="flex-1" onClick={onSave}>
          <Icon name="check" className="size-4.5" />
          Place it here
        </Button>
        <p role="status" className="tiny leading-tight">
          <span className="block font-semibold">{score === null ? "No score here" : `Scores ${Math.round(score)}`}</span>
          <span className="block text-muted">{num(squareFeet(look.size))} sq ft</span>
        </p>
      </div>
    </WorldCard>
  );
}

function TurnButton({ icon, label, disabled, onClick }: { icon: "turnLeft" | "turnRight"; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={disabled ? "In a wall it always looks out" : label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-line-strong/50 transition-colors hover:border-ink disabled:opacity-40 disabled:hover:border-line-strong/50"
    >
      <Icon name={icon} />
    </button>
  );
}
