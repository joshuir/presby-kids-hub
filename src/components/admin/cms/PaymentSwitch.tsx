"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useSiteSettings } from "./useSiteSettings";

/**
 * The subtle test ↔ live switch for checkout (Jacq, 17 Dec 2026: "prepare the two but there should be a
 * subtle button to turn it on"). Main admin only. Going live checks the public keys are live keys and
 * asks for confirmation that the secret keys are in Supabase secrets (they never touch the browser).
 * Going back to test is one click.
 */
export function PaymentSwitch({ notify, isOwner }: { notify: (m: string, t?: "ok" | "err") => void; isOwner: boolean }) {
  const st = useSiteSettings(notify);
  const [asking, setAsking] = useState(false);
  const [secretsOk, setSecretsOk] = useState(false);
  const s = st.draft;
  if (!s) return null;
  const live = s.paymentMode === "live";
  const ps = s.payPaystack !== "no";
  const fw = s.payFlutterwave !== "no";
  const psKey = String(s.paystackPublicKey ?? "").trim();
  const fwKey = String(s.flutterwavePublicKey ?? "").trim();
  const checks = [
    ...(ps ? [{ ok: psKey.startsWith("pk_live_"), label: "Paystack public key is a live key (pk_live_…) — Site settings → Shop" }] : []),
    ...(fw ? [{ ok: /^FLWPUBK-/.test(fwKey) && !/_TEST/i.test(fwKey), label: "Flutterwave public key is a live key (FLWPUBK-…, not …_TEST) — Site settings → Shop" }] : []),
    { ok: ps || fw, label: "At least one online payment provider is switched on" },
  ];
  const ready = checks.every((c) => c.ok) && secretsOk;
  const setMode = async (mode: "test" | "live") => {
    st.set("paymentMode", mode);
    // save straight away with the new mode
    await st.save({ ...s, paymentMode: mode });
    setAsking(false);
    notify(mode === "live" ? "Payments are now LIVE — real money will be taken." : "Payments are back in test mode.", "ok");
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${live ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {live ? "Live payments" : "Test mode — no money is taken"}
      </span>
      {isOwner ? (
        live ? (
          <button type="button" onClick={() => setMode("test")} className="underline underline-offset-2 hover:text-slate-800">Back to test mode</button>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="underline underline-offset-2 hover:text-slate-800" data-testid="go-live">Go live…</button>
        )
      ) : null}
      {asking ? (
        <div role="dialog" aria-modal="true" aria-labelledby="golive-t" className="fixed inset-0 z-[90] grid place-items-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-sm text-slate-700 shadow-xl">
            <h2 id="golive-t" className="text-lg font-bold text-slate-900">Switch to live payments?</h2>
            <p className="mt-1">Customers will be charged real money. Check everything below first.</p>
            <ul className="mt-4 grid gap-2">
              {checks.map((c) => (
                <li key={c.label} className="flex gap-2"><span aria-hidden>{c.ok ? "✅" : "⬜"}</span><span className={c.ok ? "" : "text-slate-900"}>{c.label}</span></li>
              ))}
              <li>
                <label className="flex cursor-pointer gap-2">
                  <input type="checkbox" checked={secretsOk} onChange={(e) => setSecretsOk(e.target.checked)} className="mt-0.5 h-4 w-4" />
                  <span>The live <strong>secret</strong> keys are saved in Supabase → Edge Functions → Secrets (PAYSTACK_SECRET_KEY / FLUTTERWAVE_SECRET_KEY). They never go in the CMS.</span>
                </label>
              </li>
            </ul>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setAsking(false)} className="rounded-lg px-4 py-2 font-bold hover:bg-slate-100">Cancel</button>
              <button type="button" disabled={!ready} onClick={() => setMode("live")} className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white disabled:opacity-40">Switch to live</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
