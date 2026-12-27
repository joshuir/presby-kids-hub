"""Builds src/lib/emoji-data.json (emoji + search words) from emojibase-data (MIT).
   npm i --prefix /tmp/em emojibase-data && python3 scripts/make-emoji.py
Left out on purpose for a children's site: alcohol, smoking, weapons, gambling and rude or frightening signs."""
import json
d = json.load(open("/tmp/em/node_modules/emojibase-data/en/data.json"))
BAD = set("🍺🍻🍷🍸🍹🍾🥂🥃🍶🚬🔫🔪🗡⚔💣🪓🏹💉💊⚰🪦⚱🔞🖕💋👙🩲🍆🍑🎰🎲👹👺👿😈👻💀☠🤬🏧🧨🪤🔮🧿🃏🎴👄🩸🫦🏩💦👅🧌🧟🧛🚱🚭🚷🚳🧙🧞🪬☪✡🕎🕉☸☯🔯🕌🛕🕍🕋☦♈♉♊♋♌♍♎♏♐♑♒♓⛎🪯👯")
FAITH = {"🙏": "pray prayer amen church thank you please god bless", "🙌": "praise hallelujah worship hosanna raise hands", "⛪": "church sunday presbyterian service worship", "✝️": "cross jesus christ god faith christian easter", "📖": "bible scripture word read lesson story",
  "🕊️": "dove peace holy spirit noah", "😇": "angel blessed heaven good", "👼": "angel baby heaven christmas", "🐑": "sheep lamb shepherd flock", "🦁": "lion judah daniel brave", "🌈": "rainbow noah promise", "⭐": "star bethlehem", "🌟": "star bethlehem shine glowing",
  "👑": "king crown jesus queen", "🍞": "bread life communion five thousand", "🐟": "fish jesus disciples", "🎶": "music sing song hymn praise", "🎵": "music sing song hymn", "🕯️": "candle light prayer advent", "🎄": "christmas tree", "❤️": "love heart jesus loves", "👏": "clap well done applause bravo", "🐋": "whale jonah", "🐳": "whale jonah",
  "🚢": "ship boat ark noah", "🪨": "rock stone david", "🔔": "bell church", "🥳": "party birthday celebrate", "🎂": "birthday cake", "🇬🇭": "ghana accra flag"}
keep = []
strip = lambda e: e.replace("\ufe0f", "")
for x in sorted((x for x in d if x.get("group") not in (None, 2)), key=lambda x: x["order"]):
    e = x["emoji"]
    if x.get("version", 0) > 14 or strip(e) in {strip(b) for b in BAD} or strip(e)[:1] in BAD: continue
    g = x["group"]
    if g == 9 and x.get("subgroup") != 98 and e not in ("🏁", "🏳️‍🌈") and False: continue
    words = " ".join(dict.fromkeys((x["label"] + " " + " ".join(x.get("tags", []))).lower().replace(":", " ").replace(",", " ").replace("“", "").replace("”", "").split()))
    keep.append([e, words + (" " + FAITH[e] if e in FAITH else ""), g])
missing = [e for e in FAITH if e not in [k[0] for k in keep]]
assert not missing, missing
json.dump(keep, open("src/lib/emoji-data.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(keep), "emoji")
