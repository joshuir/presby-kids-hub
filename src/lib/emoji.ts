/** How to open the emoji keyboard on this device (phones and tablets: the keyboard's emoji key). */
export function emojiHint() {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return "Tap 😀 or 🌐 on your keyboard to pick an emoji";
  if (/Android/.test(ua)) return "Tap the 😊 key on your keyboard to pick an emoji";
  if (/Mac/.test(ua)) return "Press Control + Command + Space for the emoji picker";
  if (/Windows/.test(ua)) return "Press the Windows key + . (full stop) for the emoji picker";
  return "Type or paste any emoji";
}
