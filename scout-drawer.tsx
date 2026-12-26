"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Drawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { steps } from "@/data/steps";
import { use3D } from "@/lib/hooks";
import { answer, starters, type Reply } from "@/lib/scout/answers";
import { closeScout, useScoutOpen } from "@/lib/scout/open";
import { canListen, canSpeak, hush, listen, speak } from "@/lib/scout/voice";
import { useView } from "@/lib/view";
import { openWorld } from "@/lib/world/open";
import { cn } from "@/lib/utils";
import { goToStep } from "@/components/check/go";
import { ScoutFace } from "./face";

const ScoutPortrait = dynamic(() => import("./portrait").then((m) => m.ScoutPortrait), { ssr: false });

interface Turn {
  id: number;
  asked: string;
  reply: Reply;
}

export function ScoutDrawer() {
  const open = useScoutOpen();
  const known = useView();
  const deep = use3D();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [aloud, setAloud] = useState(false);
  const [ear, setEar] = useState<"off" | "on" | { fail: string }>("off");
  const stop = useRef<(() => void) | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  function ask(question: string) {
    const asked = question.trim();
    if (!asked) return;
    const reply = answer(asked, known);
    setTurns((now) => [...now, { id: now.length, asked, reply }]);
    setText("");
    setEar("off");
    if (aloud) speak([reply.text, ...(reply.list ?? [])].join(". "));
  }

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns.length]);

  function close() {
    stop.current?.();
    hush();
    setEar("off");
    closeScout();
  }

  function hearOrStop() {
    if (ear === "on") {
      stop.current?.();
      return setEar("off");
    }
    hush();
    setEar("on");
    let heard = "";
    stop.current = listen({
      hear: (words, final) => {
        heard = words;
        setText(words);
        if (final) ask(words);
      },
      fail: (why) => setEar({ fail: why }),
      end: () => {
        setEar((now) => (now === "on" ? "off" : now));
        if (!heard) field.current?.focus();
      },
    });
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Ask Scout"
      description="Scout answers questions about your plan from the figures and places in it."
      footer={
        <>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              ask(text);
            }}
            className="flex items-center rounded-full border border-line-strong bg-paper pl-5 focus-within:border-ink focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-ink"
          >
            <input
              ref={field}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Your question"
              placeholder={ear === "on" ? "Listening" : "What if rent is 20,000?"}
              enterKeyHint="send"
              maxLength={200}
              className="h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
            />
            {canListen() && (
              <button type="button" onClick={hearOrStop} aria-pressed={ear === "on"} className={cn("grid size-12 shrink-0 place-items-center rounded-full transition-colors", ear === "on" ? "bg-marigold" : "hover:bg-ink/8")}>
                <Icon name="mic" />
                <span className="sr-only">{ear === "on" ? "Stop listening" : "Ask by voice"}</span>
              </button>
            )}
            <button type="submit" disabled={!text.trim()} className="grid size-12 shrink-0 place-items-center rounded-full disabled:opacity-35">
              <Icon name="send" />
              <span className="sr-only">Ask</span>
            </button>
          </form>
          <p role="status" className="mt-2 text-center tiny text-muted">
            {typeof ear === "object" ? ear.fail : ear === "on" ? "Your browser turns your speech into text." : "Answers come from your plan, worked out on this device."}
          </p>
        </>
      }
      head={
        <div className="flex items-center gap-3">
          <span className="heading-sm">Ask Scout</span>
          {canSpeak() && (
            <button
              type="button"
              aria-pressed={aloud}
              onClick={() => {
                if (aloud) hush();
                setAloud(!aloud);
              }}
              className="ml-auto flex h-11 items-center gap-2 rounded-full px-3.5 small hover:bg-ink/8"
            >
              <Icon name={aloud ? "sound" : "mute"} className="size-4.5" />
              {aloud ? "Reading aloud" : "Read aloud"}
            </button>
          )}
        </div>
      }
    >
      <div className={cn("-mx-6 overflow-hidden bg-ground-deep transition-[height] duration-500 ease-soft", turns.length ? "h-28" : "h-52")}>
        {deep && open ? <ScoutPortrait mood={ear === "on" ? "listening" : "calm"} beat={turns.length} /> : <ScoutFace className="mx-auto h-full w-24 py-4" />}
      </div>
      <div className="py-6">
        <p className="max-w-[36ch]">I look at your plan and tell you what it says, and what it does not know yet.</p>
        <ol aria-live="polite" className="mt-5 space-y-6 empty:hidden">
          {turns.map(({ id, asked, reply }) => (
            <li key={id} className="animate-arrive">
              <p className="ml-auto w-fit max-w-[85%] bg-ink px-4 py-2.5 text-ground">{asked}</p>
              <div className="mt-3 max-w-[92%]">
                <p>{reply.text}</p>
                {reply.list && reply.list.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-l-2 border-marigold pl-4">
                    {reply.list.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
                {reply.walkTo && (
                  <Button
                    size="sm"
                    tone="marigold"
                    className="mt-3 hover:bg-ink hover:text-ground"
                    onClick={() => {
                      close();
                      openWorld(reply.walkTo);
                    }}
                  >
                    <Icon name="walk" className="size-4.5" />
                    Take me there in 3D
                  </Button>
                )}
                {reply.step && (
                  <button
                    type="button"
                    className="mt-3 text-link"
                    onClick={() => {
                      close();
                      goToStep(reply.step!);
                    }}
                  >
                    Open {steps.find((s) => s.id === reply.step)!.name}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <ul className="mt-6 flex flex-wrap gap-2">
          {starters
            .filter((s) => turns.at(-1)?.asked !== s)
            .map((s) => (
              <li key={s}>
                <button type="button" onClick={() => ask(s)} className="min-h-11 rounded-full border border-line-strong/50 bg-paper px-4 py-2 text-left leading-tight transition-colors hover:border-ink">
                  {s}
                </button>
              </li>
            ))}
        </ul>
        <div ref={end} />
      </div>
    </Drawer>
  );
}
