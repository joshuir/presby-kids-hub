"use client";

import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { PresbyAvatar } from "@/components/mascots/PresbyMascot";
import { CREW, crewAvatar } from "@/lib/presbyMascots";
import { useRef, useState } from "react";
import { Camera, Loader2, Smile } from "lucide-react";
import { checkUpload, firstEmoji, notReady, saveProfile, uploadMedia } from "@/lib/cms/client";
import { emojiHint } from "@/lib/emoji";
import { cn } from "@/lib/cn";
import { AdminAvatar } from "./AdminAvatar";

const COLOURS = ["#2563EB", "#0B1530", "#FFC53D", "#FF7A59", "#22C55E", "#EC4899", "#0EA5E9", "#F8FAFC"];
const QUICK = ["🦁", "🐑", "🕊️", "📖", "⭐", "🌻", "🎵", "🙏"];

/**
 * My profile: display name and a picture (uploaded photo, or an emoji on a colour). Saved through kh_profile_save,
 * which only ever changes the signed-in admin's own row; roles and permissions are not touched here.
 */
export function ProfilePanel({ notify, name: startName, avatar: startAvatar }: { notify: (m: string, t?: "ok" | "err") => void; name: string; avatar: string }) {
  const [name, setName] = useState(startName);
  const [avatar, setAvatar] = useState(startAvatar);
  const em = avatar.startsWith("emoji:") ? avatar.slice(6).split("|") : null;
  const [emoji, setEmoji] = useState(em?.[0] ?? "🦁");
  const [colour, setColour] = useState(em?.[1] ?? "#2563EB");
  const [busy, setBusy] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const pickEmoji = (e: string, c: string) => setAvatar(`emoji:${e}|${c}`);

  const save = async () => {
    setBusy("save");
    try {
      await saveProfile(name.trim(), avatar);
      notify("Profile saved — it shows next time the CMS loads");
    } catch (e) {
      notify(notReady(e) ? "Profiles aren't switched on in the database yet (waiting for the update to be approved)." : (e as Error).message, "err");
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-bold">My profile</h2>
      <p className="mt-1 text-sm text-slate-500">Your name and picture in the CMS and the sub-admin list.</p>
      <div className="mt-4 flex items-center gap-4">
        <AdminAvatar name={name || "?"} avatar={avatar} size={72} />
        <div className="flex flex-wrap gap-2">
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setBusy("up");
              try {
                checkUpload(f, 5);
                setAvatar(await uploadMedia(f));
              } catch (x) {
                notify((x as Error).message, "err");
              } finally {
                setBusy("");
              }
            }}
          />
          <button type="button" onClick={() => file.current?.click()} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-bold text-white">
            {busy === "up" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Camera size={16} aria-hidden="true" />} Upload a photo
          </button>
          <button type="button" onClick={() => pickEmoji(emoji, colour)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-slate-100 px-4 text-sm font-bold"><Smile size={16} aria-hidden="true" /> Use an emoji</button>
          {avatar ? <button type="button" onClick={() => setAvatar("")} className="min-h-11 rounded-full px-3 text-sm font-bold text-slate-600 hover:bg-slate-100">Use initials</button> : null}
        </div>
      </div>

      <div className="mt-4" role="group" aria-label="Use a mascot">
        <span className="text-sm font-semibold text-slate-700">Or use a mascot</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {CREW.map((c) => (
            <button key={c.id} type="button" aria-label={c.label} title={c.label} aria-pressed={avatar === crewAvatar(c.id)} onClick={() => setAvatar(crewAvatar(c.id))} className={cn("rounded-full ring-2 ring-offset-2", avatar === crewAvatar(c.id) ? "ring-blue-600" : "ring-transparent hover:ring-slate-300")}>
              <PresbyAvatar id={c.id} size={44} />
            </button>
          ))}
        </div>
      </div>
      {avatar.startsWith("emoji:") ? (
        <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK.map((e) => (
              <button key={e} type="button" aria-label={`Use ${e}`} aria-pressed={emoji === e} onClick={() => { setEmoji(e); pickEmoji(e, colour); }} className={cn("grid h-11 w-11 place-items-center rounded-xl text-2xl", emoji === e ? "bg-slate-900" : "bg-white")}>{e}</button>
            ))}
            <label className="sr-only" htmlFor="pf-emoji">Any emoji</label>
            <input
              id="pf-emoji"
              placeholder="Any emoji"
              className="h-11 w-28 rounded-xl border border-slate-200 bg-white px-3 text-lg"
              onChange={(e) => {
                const g = firstEmoji(e.target.value);
                if (g) {
                  setEmoji(g);
                  pickEmoji(g, colour);
                  e.target.value = "";
                }
              }}
            />
          </div>
          <EmojiPicker onPick={(e) => { setEmoji(e); pickEmoji(e, colour); }} />
          <p className="text-xs text-slate-500">{emojiHint()}</p>
          <div className="flex flex-wrap gap-2">
            {COLOURS.map((c) => (
              <button key={c} type="button" aria-label={`Background ${c}`} aria-pressed={colour === c} onClick={() => { setColour(c); pickEmoji(emoji, c); }} className={cn("h-11 w-11 rounded-full border border-slate-200 ring-2 ring-offset-2", colour === c ? "ring-slate-900" : "ring-transparent")} style={{ background: c }} />
            ))}
          </div>
        </div>
      ) : null}

      <label className="mt-4 grid gap-1 text-sm font-semibold">
        Display name
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-slate-200 px-3" />
      </label>
      <button type="button" onClick={save} disabled={!!busy || !name.trim()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-bold text-white disabled:opacity-50">
        {busy === "save" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null} Save profile
      </button>
    </section>
  );
}
