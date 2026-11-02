import type { ResourceDoc } from "@/lib/cms/types";

export const DEFAULT_RESOURCE_CATEGORIES = ["Programmes", "Hymnals & songs", "Lesson materials", "Flyers & posters", "Videos", "Images", "Forms & policies", "Other"];

/** File kind from its name / type, for icons and filters. */
export function fileKind(name: string, type = ""): { key: "pdf" | "doc" | "slides" | "sheet" | "image" | "video" | "audio" | "link" | "file"; label: string } {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf" || type === "application/pdf") return { key: "pdf", label: "PDF" };
  if (["doc", "docx", "txt"].includes(ext)) return { key: "doc", label: ext.toUpperCase() };
  if (["ppt", "pptx"].includes(ext)) return { key: "slides", label: "Slides" };
  if (["xls", "xlsx"].includes(ext)) return { key: "sheet", label: "Sheet" };
  if (/^image\//.test(type) || ["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return { key: "image", label: "Image" };
  if (/^video\//.test(type) || ["mp4", "webm", "mov"].includes(ext)) return { key: "video", label: "Video" };
  if (/^audio\//.test(type) || ["mp3", "m4a", "wav"].includes(ext)) return { key: "audio", label: "Audio" };
  return { key: "file", label: ext ? ext.toUpperCase() : "File" };
}

export function resourceKind(r: Pick<ResourceDoc, "file" | "fileName" | "fileType" | "url">) {
  if (r.file) return fileKind(r.fileName || r.file, r.fileType);
  if (/youtu|vimeo/.test(r.url || "")) return { key: "video" as const, label: "Video" };
  return { key: "link" as const, label: "Link" };
}

export function fmtSize(n: number) {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

/** Only safe external links (https, or a site path). */
export function safeLink(url: string) {
  const u = (url || "").trim();
  return /^https:\/\//i.test(u) || /^\/(?!\/)/.test(u) ? u : "";
}
