"use client";

import { useSyncExternalStore } from "react";
import { api } from "./api";

export interface User {
  name: string;
  email: string | null;
  /** Looking around without an account. */
  guest: boolean;
}
export interface Account {
  status: "asking" | "in" | "out" | "offline";
  user: User | null;
}

const asking: Account = { status: "asking", user: null };
let state = asking;
let asked: Promise<void> | undefined;
const listeners = new Set<() => void>();
const set = (next: Account) => {
  state = next;
  listeners.forEach((notify) => notify());
};
const settle = ({ user }: { user: User | null }) => set({ status: user ? "in" : "out", user });

/** Asks the server who this is. Once per visit, unless it did not answer. */
export function whoAmI() {
  asked ??= api<{ user: User | null }>("me").then(settle, () => {
    asked = undefined;
    set({ status: "offline", user: null });
  });
  return asked;
}

export const signUp = async (form: { name: string; email: string; password: string }) => settle(await api("signup", "POST", form));
export const logIn = async (form: { email: string; password: string }) => settle(await api("login", "POST", form));
export const lookAround = async () => settle(await api("guest", "POST"));
export const logOut = async () => settle(await api("logout", "POST"));
export const deleteAccount = async () => settle(await api("me", "DELETE"));
/** The server no longer knows the session. */
export const sessionEnded = () => set({ status: "out", user: null });

export const useAccount = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      void whoAmI();
      return () => listeners.delete(notify);
    },
    () => state,
    () => asking,
  );

/** Only our own signed-in pages, so a link can never send someone elsewhere after logging in. */
export const safeNext = (next: string | null) => (next && /^\/(home|check)\/(\?[\w=&.-]*)?$/.test(next) ? next : "/home/");
