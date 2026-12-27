"use client";

import { PresbyMascot } from "@/components/mascots/PresbyMascot";

/** A loading note that only appears if loading takes longer than half a second — quick loads never flash a spinner. */
export function Loading({ label = "Loading…", page }: { label?: string; /** whole-page fallback: hold a full screen so the footer never jumps into view */ page?: boolean }) {
  return (
    <div className={`grid place-items-center text-sm text-black/50 ${page ? "min-h-[100svh]" : "min-h-[30dvh]"}`} role="status" aria-busy="true">
      <span className="load-late flex items-center gap-3">
        <PresbyMascot id="kangaroo" pose="running" size={72} alt="" move="hop" eager />
        {label}
      </span>
    </div>
  );
}

export function LoadError({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">
      {message}{" "}
      {retry ? (
        <button type="button" className="inline-flex min-h-11 items-center font-semibold underline" onClick={retry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
