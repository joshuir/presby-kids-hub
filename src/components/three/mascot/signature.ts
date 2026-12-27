import type { Kind } from "./characters";
import type { Rig } from "./build";

type Gsap = typeof import("gsap").gsap;
type TL = ReturnType<Gsap["timeline"]>;

/**
 * One small habit per character, played now and then while it waits and as one of its tap reactions. This is where the
 * personalities show: Leo roars, Ollie nudges his glasses, Tobi hides in his scarf, Finn winks, Bea takes off.
 * Every move ends exactly where it started, so it can follow anything and be followed by anything.
 */
export function signature(gsap: Gsap, r: Rig, kind: Kind): TL {
  const t = gsap.timeline();
  const f = r.face;
  const { hips, chest, head, armL, armR, foreR, foreL, tail, earL, earR } = r;
  const rest = r.armRest;
  const ease = "sine.inOut", out = "power2.out", back = "back.out(1.8)";
  const back0 = (d = 0.4, at = ">") => {
    t.to([head.act.rotation, chest.act.rotation, armL.act.rotation, armR.act.rotation, foreR.act.rotation, foreL.act.rotation], { x: 0, y: 0, z: 0, duration: d, ease: out }, at);
    t.to([hips.act.position, head.act.position], { x: 0, y: 0, z: 0, duration: d, ease: out }, "<");
  };
  const say = (open: number, d: number, at: string | number = ">") => t.to(f, { open, duration: d, ease }, at);
  const hop = (h: number, d = 0.2) => {
    t.to(hips.act.scale, { y: 0.88, x: 1.07, z: 1.07, duration: 0.1 })
      .to(hips.act.position, { y: h, duration: d, ease: out })
      .to(hips.act.scale, { y: 1.07, x: 0.96, z: 0.96, duration: d }, "<")
      .to(hips.act.position, { y: 0, duration: d, ease: "power2.in" })
      .to(hips.act.scale, { y: 0.92, x: 1.05, z: 1.05, duration: 0.07 })
      .to(hips.act.scale, { y: 1, x: 1, z: 1, duration: 0.22, ease: back });
  };
  switch (kind) {
    case "lamb": // a happy little shiver through the wool
      t.to(f, { lid: 1, joy: 1, duration: 0.18 }).to([chest.act.rotation, head.act.rotation], { z: 0.07, duration: 0.07, repeat: 7, yoyo: true, ease }).to(f, { lid: 0, joy: 0, duration: 0.2 });
      back0(0.2);
      break;
    case "lion": // breathes in… and roars
      t.to(chest.act.rotation, { x: -0.12, duration: 0.35, ease: out }).to(head.act.rotation, { x: -0.2, duration: 0.35, ease: out }, "<");
      t.to(f, { open: 1, mw: 1.35, browL: -0.3, browR: 0.3, duration: 0.16 }).to(head.act.rotation, { x: 0.1, duration: 0.16, ease: back }, "<").to(head.act.rotation, { z: 0.05, duration: 0.06, repeat: 7, yoyo: true });
      t.to(f, { open: 0, mw: 1, browL: 0, browR: 0, duration: 0.25 });
      back0();
      break;
    case "owl": // tilts his head and nudges his glasses
      t.to(head.act.rotation, { z: 0.38, duration: 0.45, ease: back }).to(f, { lid: 0.35, duration: 0.2 }, "<");
      if (r.specs) t.to(r.specs.position, { y: "-=0.05", duration: 0.25, ease }).to(armR.act.rotation, { z: 2.1, x: -0.7, duration: 0.3, ease: out }, "<").to(r.specs.position, { y: "+=0.05", duration: 0.14, ease: back });
      t.to(f, { lid: 0, duration: 0.15 });
      back0(0.45);
      break;
    case "bear": // pats his tummy
      t.to([armL.act.rotation, armR.act.rotation], { x: -0.75, duration: 0.3, ease: out }).to(armR.act.rotation, { z: -rest - 0.35, duration: 0.3 }, "<").to(armL.act.rotation, { z: rest + 0.35, duration: 0.3 }, "<");
      t.to(f, { lid: 1, joy: 1, duration: 0.2 }, "<").to(chest.act.scale, { x: 1.05, z: 1.05, duration: 0.14, repeat: 5, yoyo: true, ease }).to(f, { lid: 0, joy: 0, duration: 0.2 });
      back0();
      break;
    case "dove": // a gentle bow, offering the sprig
      t.to(chest.act.rotation, { x: 0.3, duration: 0.5, ease }).to(f, { lid: 1, joy: 1, duration: 0.25 }, "<").to([armL.act.rotation], { z: -0.7, duration: 0.4, ease: out }, "<").to([armR.act.rotation], { z: 0.7, duration: 0.4, ease: out }, "<").to(f, { lid: 0, joy: 0, duration: 0.2, delay: 0.25 });
      back0(0.5);
      break;
    case "fox": // a wink over the shoulder with a swish of the tail
      t.to(head.act.rotation, { z: -0.16, y: 0.2, duration: 0.3, ease: back }).to(f, { wink: 1, mw: 1.15, duration: 0.12 });
      if (tail) t.to(tail.act.rotation, { y: 0.6, duration: 0.22, repeat: 3, yoyo: true, ease }, "<");
      t.to(f, { wink: 0, mw: 1, duration: 0.15 });
      back0();
      break;
    case "bird": // sings three notes to the sky
      t.to(head.act.rotation, { x: -0.32, duration: 0.25, ease: out }).to(f, { lid: 1, joy: 1, duration: 0.2 }, "<");
      for (const o of [0.7, 0.5, 1]) { say(o, 0.11); say(0.05, 0.12); }
      t.to(f, { lid: 0, joy: 0, duration: 0.2 });
      back0();
      break;
    case "whale": { // a deep breath, and the spout
      const s = r.live.find((l) => l.tag === "spout")?.o;
      t.to(hips.act.scale, { y: 0.93, x: 1.04, z: 1.04, duration: 0.4, ease });
      if (s) t.to(s.scale, { y: 1.75, x: 1.3, z: 1.3, duration: 0.2, ease: back }).to(s.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: "elastic.out(1,0.4)" });
      t.to(hips.act.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: back }, "<").to(chest.act.rotation, { z: 0.14, duration: 0.5, repeat: 1, yoyo: true, ease }, "<");
      break;
    }
    case "fish": // darts forward and back in a loop of bubbles
      t.to(chest.act.rotation, { y: 0.45, duration: 0.14, repeat: 3, yoyo: true, ease }).to(hips.act.position, { y: 0.16, x: 0.1, duration: 0.3, ease: out }, "<").to(f, { open: 0.7, mw: 0.5, duration: 0.15 }, "<").to(f, { open: 0, mw: 1, duration: 0.2 });
      back0(0.45);
      break;
    case "bee": // takes off, hovers, lands
      t.to(hips.act.position, { y: 0.34, duration: 0.45, ease: out }).to([r.legL.act.rotation, r.legR.act.rotation], { x: 0.5, duration: 0.3 }, "<").to(hips.act.position, { x: 0.12, duration: 0.3, ease }).to(hips.act.position, { x: -0.12, duration: 0.45, ease }).to(hips.act.position, { x: 0, y: 0, duration: 0.45, ease: "power2.in" }).to([r.legL.act.rotation, r.legR.act.rotation], { x: 0, duration: 0.25 }, "<");
      t.to(hips.act.scale, { y: 0.92, x: 1.05, z: 1.05, duration: 0.08 }).to(hips.act.scale, { x: 1, y: 1, z: 1, duration: 0.25, ease: back });
      break;
    case "turtle": // ducks into his scarf, peeks, comes out smiling
      t.to(head.act.position, { y: -0.2, z: -0.04, duration: 0.4, ease }).to(f, { lid: 0.5, duration: 0.3 }, "<").to({}, { duration: 0.35 }).to(f, { lid: 0, duration: 0.15 }).to(head.act.position, { y: 0, z: 0, duration: 0.55, ease: back }).to(f, { mw: 1.15, duration: 0.2, repeat: 1, yoyo: true }, "<");
      break;
    case "bunny": // a quick double hop, ears up
      if (earL) t.to(earL.act.rotation, { z: -0.25, duration: 0.15, ease: back });
      hop(0.24, 0.17);
      hop(0.34, 0.2);
      if (earL) t.to(earL.act.rotation, { z: 0, duration: 0.4, ease: back });
      break;
    case "giraffe": // stretches up for a better look and flutters her lashes
      t.to(head.act.position, { y: 0.1, duration: 0.5, ease: out }).to(head.act.rotation, { z: 0.16, duration: 0.5, ease }, "<").to(f, { lid: 1, duration: 0.08, repeat: 3, yoyo: true }).to(head.act.rotation, { z: -0.14, duration: 0.5, ease });
      back0(0.5);
      break;
    case "kangaroo": { // one big bounce; the joey pops up a beat later
      hop(0.45, 0.24);
      const j = r.live.find((l) => l.tag === "joey");
      if (j) t.to(j.o.scale, { y: 1.25, duration: 0.14, ease: out }, "-=0.35").to(j.o.scale, { y: 1, duration: 0.4, ease: back });
      break;
    }
    case "monkey": // scratches his head, then grins
      t.to(armR.act.rotation, { z: 2.35 - rest, duration: 0.3, ease: back }).to(foreR.act.rotation, { z: 0.9, duration: 0.3 }, "<").to(head.act.rotation, { z: -0.18, duration: 0.3 }, "<").to(foreR.act.rotation, { z: 1.2, duration: 0.09, repeat: 5, yoyo: true, ease }).to(f, { open: 0.6, lid: 1, joy: 1, duration: 0.2 });
      t.to(f, { open: 0, lid: 0, joy: 0, duration: 0.25, delay: 0.3 });
      back0();
      break;
    case "zebra": // shakes out the mane
      t.to(head.act.rotation, { y: 0.35, z: 0.1, duration: 0.09, repeat: 7, yoyo: true, ease }).to(f, { lid: 1, duration: 0.1 }, 0).to(f, { lid: 0, duration: 0.15 }, ">-0.1");
      if (earR && earL) t.to([earL.act.rotation, earR.act.rotation], { x: 0.3, duration: 0.1, repeat: 3, yoyo: true }, 0.1);
      back0();
      break;
    case "crocodile": // two playful snaps
      t.to(head.act.rotation, { x: -0.22, duration: 0.22, ease: out }).to(head.act.rotation, { x: 0.1, duration: 0.08, ease: "power3.in" }).to(head.act.rotation, { x: -0.16, duration: 0.16, ease: out }).to(head.act.rotation, { x: 0.08, duration: 0.07, ease: "power3.in" }).to(f, { lid: 1, joy: 1, duration: 0.15 }).to(f, { lid: 0, joy: 0, duration: 0.2, delay: 0.3 });
      back0();
      break;
    case "crow": // hops, tilts and says one word
      t.to(head.act.rotation, { z: 0.3, duration: 0.18, ease: back });
      say(0.9, 0.08); say(0, 0.12);
      hop(0.2, 0.14);
      back0(0.3);
      break;
    case "parrot": // the head-bob dance
      for (let i = 0; i < 4; i++) t.to(head.act.position, { y: -0.07, duration: 0.11, ease }).to(head.act.position, { y: 0.02, duration: 0.11, ease }).to(head.act.rotation, { z: i % 2 ? 0.2 : -0.2, duration: 0.2, ease }, "<-0.1");
      say(0.9, 0.09); say(0, 0.1);
      back0();
      break;
  }
  return t;
}
