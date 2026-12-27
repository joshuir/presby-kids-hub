import type { ReactNode } from "react";
import type { CrewId, CrewPose } from "@/lib/presbyMascots";
import { cn } from "@/lib/cn";
import { PresbyMascot } from "./PresbyMascot";

/** A short message with a mascot beside it: nothing planned yet, thank you, not found. */
export function CrewNote({ id, pose, children, className, size = 104, role }: { id: CrewId; pose: CrewPose; children: ReactNode; className?: string; size?: number; role?: "status" }) {
  return (
    <div role={role} className={cn("flex items-center gap-4", className)}>
      <PresbyMascot id={id} pose={pose} size={size} alt="" className="shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
