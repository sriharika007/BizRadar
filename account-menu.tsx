"use client";

import { useRouter } from "next/navigation";
import { AlertDialog, DropdownMenu } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteAccount, logOut, type User } from "@/lib/account";
import { forgetSpots, saveNow } from "@/lib/spots";

const item = "flex h-11 cursor-pointer items-center px-4 outline-none data-highlighted:bg-ink/8";

export function AccountMenu({ user }: { user: User }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function leave(how: () => Promise<void>) {
    setFailed(null);
    try {
      await saveNow();
      await how();
      forgetSpots();
    } catch (e) {
      setFailed((e as Error).message);
    }
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="grid size-11 place-items-center rounded-full bg-ink text-base font-semibold text-ground transition-colors hover:bg-ink-deep data-[state=open]:bg-ink-deep">
          <span aria-hidden>{user.name.charAt(0).toUpperCase()}</span>
          <span className="sr-only">Your account</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} className="z-50 w-64 animate-arrive bg-paper py-2 text-ink shadow-[0_4px_24px_rgb(7_42_46/0.22)]">
            <div className="border-b border-line px-4 pt-1.5 pb-3">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate small text-muted">{user.guest ? "Kept for 3 days" : user.email}</p>
            </div>
            {user.guest && (
              <DropdownMenu.Item className={item} onSelect={() => router.push("/login/?new=1")}>
                Create an account
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item className={item} onSelect={() => router.push("/home/")}>
              Your spots
            </DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => void leave(logOut)}>
              Log out
            </DropdownMenu.Item>
            <DropdownMenu.Item className={`${item} text-alert`} onSelect={() => setAsking(true)}>
              {user.guest ? "Delete these spots" : "Delete account"}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <AlertDialog.Root open={asking || failed !== null} onOpenChange={(open) => !open && (setAsking(false), setFailed(null))}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 animate-shade-in bg-ink-deep/45" />
          <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-1/2 bg-ground p-6 outline-none">
            <AlertDialog.Title className="heading-sm">{failed ? "That did not work" : user.guest ? "Delete these spots?" : "Delete your account?"}</AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-muted">{failed ?? "Every spot and figure saved here is deleted for good. This cannot be undone."}</AlertDialog.Description>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {!failed && (
                <AlertDialog.Action asChild>
                  <Button size="sm" onClick={() => void leave(deleteAccount)}>
                    Delete everything
                  </Button>
                </AlertDialog.Action>
              )}
              <AlertDialog.Cancel asChild>
                <Button size="sm" tone="outline">
                  {failed ? "Close" : "Keep it"}
                </Button>
              </AlertDialog.Cancel>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}
