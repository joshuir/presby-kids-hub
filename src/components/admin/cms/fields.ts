import { clip } from "@/lib/emoji";
import type { CollectionName } from "@/lib/cms/types";

export type FieldType =
  | "text"
  /** HH:MM, picked on an Apple-style scroll wheel (or typed) */
  | "time"
  | "textarea"
  | "number"
  | "select"
  | "color"
  | "date"
  | "lines"
  | "media"
  | "video"
  | "mediaList"
  | "resources"
  | "stock"
  | "colorways"
  | "options"
  | "classRef"
  | "ref"
  | "refs"
  | "imageList"
  /** people with an optional photo: [{ name, role, photo }] (also reads older "Name — role" lines) */
  | "people"
  /** video URLs: paste a YouTube / Vimeo link or upload a file */
  | "videoList"
  /** an ordered list of references (add, reorder, remove) */
  | "orderedRefs"
  /** a file in the private Resource Vault (stores the path plus fileName / fileType / fileSize) */
  | "vaultFile"
  /** pick from a list (lookups[source]) or type a new value */
  | "category"
  /** not a value: a titled divider that groups the fields below it */
  | "heading"
  /** Watch & learn: the video's questions (AI drafts + teacher review), saved in the questions collection */
  | "videoQuiz";

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  help?: string;
  required?: boolean;
  wide?: boolean;
  /** for ref/refs fields: which lookup list to choose from (teachers, classes, events, lessons) */
  source?: string;
  /** for media fields: file types the upload button accepts (default images) */
  accept?: string;
};

const STATUS_HELP = "Use Publish / Unpublish / Schedule below to control when families see it.";

export const SCHEMAS: Record<Exclude<CollectionName, "leaderboard">, Field[]> = {
  settings: [
    { key: "_h_site", label: "Site & header", type: "heading" },
    { key: "siteName", label: "Site name", type: "text", required: true },
    { key: "churchName", label: "Church name (under the logo)", type: "text" },
    { key: "ctaLabel", label: "Header button text", type: "text" },

    { key: "_h_switch", label: "Pages & interactive spaces", type: "heading", help: "Switch a page off and it leaves the menu and footer; its address shows a friendly 'resting' note. Sections inside a page are hidden in Page layouts." },
    { key: "pageBlog", label: "Blog page", type: "select", options: ["yes", "no"] },
    { key: "pageGallery", label: "Gallery page", type: "select", options: ["yes", "no"] },
    { key: "pageEvents", label: "Events page", type: "select", options: ["yes", "no"] },
    { key: "pageGames", label: "Bible Games (Kids Zone)", type: "select", options: ["yes", "no"] },
    { key: "pageShop", label: "Clothing collection (shop)", type: "select", options: ["yes", "no"] },
    { key: "pageResources", label: "Resources page", type: "select", options: ["yes", "no"] },
    { key: "allowComments", label: "Comments on posts (families and teachers)", type: "select", options: ["yes", "no"], help: "Comments are always moderated before they appear." },
    { key: "allowReactions", label: "Likes and emoji reactions on posts", type: "select", options: ["yes", "no"] },
    { key: "allowLeaderboard", label: "Games leaderboard (nicknames only)", type: "select", options: ["yes", "no"] },
    { key: "_h_motion", label: "Animations & effects", type: "heading", help: "Changes apply on the next page load — no redeploy needed." },
    { key: "animationLevel", label: "Animations across the site", type: "select", options: ["full", "reduced", "off"], help: "full = every effect · reduced = gentle fades only · off = none." },
    { key: "reduceMotionMode", label: "Visitors whose device asks for reduced motion", type: "select", options: ["full", "gentle", "off"], help: "full = everyone gets the same full animation, whatever their device asks (current choice) · gentle = soft fades, no movement · off = no animation at all." },
    { key: "fxHeroIntro", label: "Page heroes animate in", type: "select", options: ["yes", "no"] },
    { key: "fxCursor", label: "Custom cursor with labels (mouse only)", type: "select", options: ["yes", "no"] },
    { key: "fxSpotlight", label: "Card spotlight that follows the mouse", type: "select", options: ["yes", "no"] },
    { key: "fxScramble", label: "Menu text shuffle on hover", type: "select", options: ["yes", "no"] },
    { key: "fxParallax", label: "Parallax photos while scrolling", type: "select", options: ["yes", "no"] },
    { key: "fxSmooth", label: "Smooth scrolling (mouse and trackpad only)", type: "select", options: ["yes", "no"] },
    { key: "fxMagnetic", label: "Magnetic buttons", type: "select", options: ["yes", "no"] },
    { key: "fxTilt", label: "3D tilt on stat cards", type: "select", options: ["yes", "no"] },
    { key: "fx3d", label: "Floating 3D shapes behind page headers (Three.js)", type: "select", options: ["yes", "no"], help: "Soft stars and bubbles that drift behind the hero sections. Switched off automatically for visitors who prefer less motion." },
    { key: "mascot3d", label: "Mascots in live 3D", type: "select", options: ["on", "off"], help: "on: every mascot is a live 3D character (the drawing shows while it loads and on devices that can't run 3D) · off: drawings everywhere" },
    { key: "mascot3dPhones", label: "3D mascots on phones", type: "select", options: ["3d", "2d"], help: "2d keeps phones on the drawings to save battery" },
    { key: "mascot3dQuality", label: "3D mascot sharpness", type: "select", options: ["auto", "high", "low"], help: "auto suits most devices; low is lighter for older phones" },
    { key: "mascotDrag", label: "Children can pick up, drop and spin the big mascots", type: "select", options: ["yes", "no"] },
    { key: "fxProgress", label: "Reading-progress bar at the top (retired)", type: "select", options: ["yes", "no"], help: "Removed 18 Dec 2026: on iPhones it showed as a black block behind the header. The Back to top button's ring shows reading progress instead." },
    { key: "fxPageFade", label: "Page transitions (colour curtain + fade)", type: "select", options: ["yes", "no"] },
    { key: "galleryStripSeconds", label: "Gallery strips — seconds per full loop (lower = faster)", type: "number" },
    { key: "galleryRotateSeconds", label: "Gallery collages — seconds per photo change", type: "number" },
    { key: "shopRotateSeconds", label: "Clothing carousels — seconds per slide", type: "number" },

    { key: "_h_home", label: "Home page", type: "heading" },
    { key: "heroBadge", label: "Home — badge above the headline", type: "text" },
    { key: "heroTitle", label: "Home — headline (first line)", type: "text" },
    { key: "heroWords", label: "Home — typed words (one per line)", type: "lines" },
    { key: "heroWordsEffect", label: "Home — how the words change", type: "select", options: ["type", "fade", "static"], help: "type = typed letter by letter · fade = whole words fade in turn · static = first word only. Visitors whose device asks for reduced motion always get the gentle fade." },
    { key: "heroWordsSpeed", label: "Home — word speed (1 = normal, 2 = twice as fast, 0.5 = slower)", type: "number" },
    { key: "heroSubtitle", label: "Home — subtitle", type: "textarea", wide: true },
    { key: "heroImage", label: "Home — hero photo (optional; replaces the illustration)", type: "media" },
    { key: "heroSticker", label: "Home — sticker by the artwork (visitors can drag it)", type: "select", options: ["dove", "heart", "star", "rainbow", "sun", "crest", "image"], help: "crest = the church badge · image = your own picture below. Move or resize it in Website → Home hero layout." },
    { key: "heroSticker2", label: "Home — second sticker", type: "select", options: ["sun", "star", "heart", "rainbow", "dove", "crest", "image"] },
    { key: "heroStickerImage", label: "Home — sticker picture (when a sticker is set to image)", type: "media" },
    { key: "heroPhotos", label: "Home — the two polaroid photos beside the artwork", type: "imageList", wide: true, help: "Move, resize or hide them in Website → Home hero layout." },
    { key: "serviceTimes", label: "Service times (one per line: Name|Time)", type: "lines", wide: true },
    { key: "welcomeTitle", label: "Welcome — title", type: "text" },
    { key: "welcomeName", label: "Welcome — signed by", type: "text" },
    { key: "welcomeRole", label: "Welcome — role", type: "text" },
    { key: "welcomeText", label: "Welcome — message", type: "textarea", wide: true },
    { key: "stats", label: "Stats (one per line: label|value)", type: "lines", wide: true },
    { key: "sundayTitle", label: "Sunday section — title", type: "text" },
    { key: "sundayImage", label: "Sunday section — photo (optional)", type: "media" },
    { key: "sundayIntro", label: "Sunday section — intro", type: "textarea", wide: true },
    { key: "sundaySteps", label: "Sunday steps (one per line: Title|Text)", type: "lines", wide: true },
    { key: "groups", label: "Age groups (one per line: key|Name|Ages|Description) — keys: beginners, primary, juniors, seniors", type: "lines", wide: true },
    { key: "featuredLessonId", label: "Featured Bible lesson (home page)", type: "ref", source: "lessons", wide: true },

    { key: "_h_about", label: "About page", type: "heading", help: "The page hero is edited under Page heroes → About us." },
    { key: "aboutSections", label: "Sections (one per line: id|label|yes/no) — reorder lines to reorder the page", type: "lines", wide: true, help: "ids: about-us, team, history, achievements" },
    { key: "aboutTitle", label: "Headline", type: "text" },
    { key: "aboutSubtitle", label: "Subtitle", type: "text" },
    { key: "visionTitle", label: "Vision — heading", type: "text" },
    { key: "vision", label: "Vision — text", type: "textarea", wide: true },
    { key: "missionTitle", label: "Mission — heading", type: "text" },
    { key: "missionIntro", label: "Mission — intro", type: "text", wide: true },
    { key: "missionItems", label: "Mission — points (one per line: Title|Text)", type: "lines", wide: true },
    { key: "teamTitle", label: "Team — heading", type: "text", wide: true },
    { key: "teamIntro", label: "Team — intro", type: "textarea", wide: true },
    { key: "historyTitle", label: "History — heading", type: "text" },
    { key: "historyIntro", label: "History — intro", type: "textarea", wide: true },
    { key: "historyPdf", label: "History — downloadable document (PDF or Word)", type: "media", accept: "application/pdf,.doc,.docx" },
    { key: "achievementsTitle", label: "Achievements — heading", type: "text", wide: true },

    { key: "_h_shop", label: "Shop & checkout", type: "heading", help: "Products, prices, sizes, colours, photos and stock are edited under Kids Zone → Clothing; orders under Kids Zone → Orders." },
    { key: "payPaystack", label: "Offer Paystack (card + Mobile Money)", type: "select", options: ["yes", "no"] },
    { key: "paystackPublicKey", label: "Paystack public key (pk_test_… or pk_live_…)", type: "text", wide: true, help: "The SECRET key never goes here — add it in Supabase → Edge Functions → Secrets as PAYSTACK_SECRET_KEY." },
    { key: "payFlutterwave", label: "Offer Flutterwave (card + Mobile Money)", type: "select", options: ["yes", "no"] },
    { key: "flutterwavePublicKey", label: "Flutterwave public key (FLWPUBK_TEST-… or FLWPUBK-…)", type: "text", wide: true, help: "The SECRET key goes in Supabase → Edge Functions → Secrets as FLUTTERWAVE_SECRET_KEY." },
    { key: "payLater", label: "Offer 'pay when you collect / on delivery' (cash or MoMo)", type: "select", options: ["yes", "no"] },
    { key: "shopCurrency", label: "Currency code", type: "text" },
    { key: "shopDelivery", label: "Offer home delivery", type: "select", options: ["yes", "no"] },
    { key: "freeDeliveryOver", label: "Free delivery on orders over (0 = never)", type: "number" },
    { key: "deliveryAreas", label: "Delivery areas (one per line: Area|fee)", type: "lines", wide: true },
    { key: "collectionPoints", label: "Collection points (one per line)", type: "lines", wide: true },
    { key: "sizeGuide", label: "Size guide (one per line: Size code|Label|Chest cm|Length cm)", type: "lines", wide: true },
    { key: "shopNotice", label: "Note shown in the bag and at checkout", type: "textarea", wide: true },
    { key: "shopReturns", label: "Returns & swaps text", type: "textarea", wide: true },

    { key: "_h_blog", label: "Blog", type: "heading" },
    { key: "commentsOpen", label: "Allow comments", type: "select", options: ["yes", "no"] },
    { key: "commentsNote", label: "Note shown above the comment box", type: "textarea", wide: true },

    { key: "_h_app", label: "Mobile app section", type: "heading" },
    { key: "showApp", label: "Show the mobile app section", type: "select", options: ["yes", "no"] },
    { key: "appTitle", label: "App — title", type: "text" },
    { key: "appText", label: "App — text", type: "text", wide: true },
    { key: "googlePlayUrl", label: "App — Google Play link", type: "text" },
    { key: "appStoreUrl", label: "App — App Store link", type: "text" },

    { key: "_h_seo", label: "SEO & analytics", type: "heading" },
    { key: "seoDescription", label: "Default search description (about 150 characters)", type: "textarea", wide: true },
    { key: "seoImage", label: "Default share image (1200 × 630)", type: "media" },
    { key: "gaId", label: "Google Analytics 4 measurement ID (G-…)", type: "text", help: "Loads only after a visitor accepts analytics cookies." },
    { key: "gtmId", label: "Google Tag Manager container ID (GTM-…, optional)", type: "text", help: "Also waits for consent. Use GA4 or GTM — you don't need both." },
    { key: "gscVerification", label: "Google Search Console verification code", type: "text", help: "The code from Search Console's \"HTML tag\" method (only the content=\"…\" part). DNS verification is even more reliable — see the guide in the release notes." },
    { key: "_h_vault", label: "Resource vault", type: "heading" },
    { key: "resourcesTitle", label: "Resource vault — page intro", type: "textarea", wide: true },
    { key: "resourceCategories", label: "Resource categories (one per line, in the order shown)", type: "lines", wide: true },
    { key: "_h_contact", label: "Contact, social & footer", type: "heading" },
    { key: "phone", label: "Phone", type: "text" },
    { key: "whatsapp", label: "WhatsApp number", type: "text", help: "Social accounts are managed in Website → Social media." },
    { key: "email", label: "Email", type: "text" },
    { key: "address", label: "Address", type: "text", wide: true },
    { key: "mapQuery", label: "Google Maps search", type: "text", wide: true },
    { key: "newsletterTitle", label: "Newsletter — title", type: "text" },
    { key: "newsletterText", label: "Newsletter — text", type: "text" },
    { key: "footerTagline", label: "Footer — tagline under the logo", type: "text", wide: true },
    { key: "footerLinks", label: "Footer — links (one per line: Label|/page/)", type: "lines", wide: true },
    { key: "footerBlurb", label: "About-the-ministry blurb (used when the tagline is empty)", type: "textarea", wide: true },

    { key: "_h_policy", label: "Policy pages", type: "heading" },
    { key: "pagesUpdated", label: "'Last updated' date", type: "text" },
    { key: "safeguardingBody", label: "Safeguarding page (## heading, - bullet, **bold**)", type: "textarea", wide: true },
    { key: "accessibilityBody", label: "Accessibility page", type: "textarea", wide: true },
    { key: "privacyBody", label: "Privacy page", type: "textarea", wide: true },
    { key: "cookiesBody", label: "Cookie policy page", type: "textarea", wide: true },
    { key: "termsBody", label: "Terms page", type: "textarea", wide: true },
  ],
  classes: [
    { key: "name", label: "Class name", type: "text", required: true },
    { key: "group", label: "Age group", type: "select", options: ["beginners", "primary", "juniors", "seniors"] },
    { key: "number", label: "Number within group", type: "number" },
    { key: "ageRange", label: "Age range (e.g. Age 3–4)", type: "text" },
    { key: "room", label: "Room", type: "text" },
    { key: "schedule", label: "Schedule", type: "text" },
    { key: "color", label: "Badge colour", type: "color" },
    { key: "order", label: "Display order", type: "number" },
    { key: "teacherIds", label: "Teachers", type: "refs", source: "teachers", wide: true },
    { key: "description", label: "Description", type: "textarea", wide: true },
  ],
  resources: [
    { key: "title", label: "Title", type: "text", required: true, wide: true },
    { key: "category", label: "Category", type: "category", source: "resourceCategories", required: true, help: "Pick one, or type a new category. Manage the list in Site settings → Resource vault." },
    { key: "visibility", label: "Who can see it", type: "select", options: ["public", "teachers", "admins"], help: "public = everyone on the website · teachers = signed-in teachers and admins · admins = people who manage the vault. Files stay private storage either way; downloads use short-lived links." },
    { key: "file", label: "File (PDF, Word, PowerPoint, Excel, image, audio or video — up to 100 MB)", type: "vaultFile", wide: true },
    { key: "url", label: "…or a link (YouTube, Google Drive, website)", type: "text", wide: true },
    { key: "description", label: "Description", type: "textarea", wide: true },
    { key: "tags", label: "Search words (one per line)", type: "lines" },
    { key: "classIds", label: "Classes it's for (optional)", type: "refs", source: "classes", wide: true },
    { key: "date", label: "Date", type: "date" },
    { key: "thumb", label: "Cover image (optional)", type: "media" },
    { key: "featured", label: "Feature at the top", type: "select", options: ["no", "yes"] },
    { key: "order", label: "Display order", type: "number" },
  ],
  lessons: [
    { key: "_h_basics", label: "The lesson", type: "heading" },
    { key: "title", label: "Lesson title", type: "text", required: true, wide: true },
    { key: "classId", label: "Class", type: "classRef", required: true },
    { key: "lessonDate", label: "Sunday date", type: "date", required: true, help: "Families see only each class's current lesson. Earlier lessons move to the Previous lessons archive, which only teachers and admins can open." },
    { key: "slug", label: "URL name (letters, numbers, dashes)", type: "text", help: "Leave empty to create it from the title." },
    { key: "bibleRef", label: "Bible passage", type: "text", required: true },
    { key: "topic", label: "Topic", type: "text" },
    { key: "mainThrust", label: "Main thrust (the one big idea)", type: "textarea", wide: true },
    { key: "objectives", label: "Learning objectives (one per line)", type: "lines", wide: true },
    { key: "objective", label: "Short objective for families (optional)", type: "textarea", wide: true },
    { key: "memoryVerse", label: "Memory verse (text only)", type: "text", wide: true },
    { key: "memoryRef", label: "Memory verse reference", type: "text" },
    { key: "_h_teach", label: "Teaching content", type: "heading" },
    { key: "content", label: "Full lesson content", type: "textarea", wide: true, help: "The whole lesson plan. Use ## for headings, - for lists, **bold** and [link text](https://…)." },
    { key: "story", label: "The Bible story for children (blank line between paragraphs)", type: "textarea", wide: true },
    { key: "hymns", label: "Hymns & songs (one per line: Title|Hymn number or book|Link)", type: "lines", wide: true },
    { key: "discussion", label: "Discussion questions (one per line)", type: "lines", wide: true },
    { key: "activityTitle", label: "Activity title", type: "text" },
    { key: "activitySteps", label: "Activity steps (one per line)", type: "lines", wide: true },
    { key: "prayer", label: "Prayer", type: "textarea", wide: true },
    { key: "_h_media", label: "Flyer, video & downloads", type: "heading" },
    { key: "flyerUrl", label: "Lesson flyer (image or PDF)", type: "media" },
    { key: "storyVideoUrl", label: "Bible story video (YouTube link or upload)", type: "video" },
    { key: "introVideoUrl", label: "Intro video (optional)", type: "video" },
    { key: "bannerUrl", label: "Banner (wide image)", type: "media" },
    { key: "storyMedia", label: "Story pictures & videos", type: "mediaList", wide: true },
    { key: "resources", label: "Downloads (use #print for the printable lesson sheet)", type: "resources", wide: true },
  ],
  teachers: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "role", label: "Role", type: "text" },
    { key: "team", label: "Team (About page filter)", type: "select", options: ["beginners", "primary", "juniors", "seniors", "leadership"] },
    { key: "since", label: "Serving since (year)", type: "text" },
    { key: "photo", label: "Portrait photo (portrait/upright crop looks best)", type: "media" },
    { key: "quote", label: "Short quote shown with the portrait", type: "text", wide: true },
    { key: "order", label: "Display order", type: "number" },
    { key: "classIds", label: "Classes", type: "refs", source: "classes", wide: true },
    { key: "bio", label: "Short bio", type: "textarea", wide: true },
    { key: "highlights", label: "Credentials & highlights (one per line)", type: "lines", wide: true },
  ],
  posts: [
    { key: "kind", label: "Post type", type: "select", options: ["news", "verse", "photo", "video", "event"] },
    { key: "authorId", label: "Posted by", type: "ref", source: "teachers" },
    { key: "date", label: "Date", type: "date", required: true },
    { key: "pinned", label: "Pin to top", type: "select", options: ["no", "yes"] },
    { key: "body", label: "Post text", type: "textarea", required: true, wide: true },
    { key: "verse", label: "Verse (for verse posts)", type: "text", wide: true },
    { key: "verseRef", label: "Verse reference", type: "text" },
    { key: "eventId", label: "Event (for event posts)", type: "ref", source: "events" },
    { key: "images", label: "Photos", type: "imageList", wide: true },
    { key: "videoUrl", label: "Video (YouTube link or upload)", type: "video" },
    { key: "audioUrl", label: "Audio (MP3 upload or link)", type: "media", accept: "audio/mpeg" },
  ],
  events: [
    { key: "title", label: "Event title", type: "text", required: true, wide: true },
    { key: "category", label: "Type", type: "select", options: ["Special days", "Family", "Camp", "Outreach", "Club"] },
    { key: "when", label: "When & where", type: "heading", help: "Upcoming, happening now and finished are worked out from these dates and times automatically." },
    { key: "date", label: "Date", type: "date", required: true },
    { key: "endDate", label: "Last day (only for events over several days)", type: "date" },
    { key: "startTime", label: "Start time", type: "time" },
    { key: "endTime", label: "End time", type: "time" },
    { key: "location", label: "Venue", type: "text", wide: true },
    { key: "about", label: "About the event", type: "heading" },
    { key: "description", label: "Short description (cards and calendar)", type: "textarea", wide: true },
    { key: "details", label: "Full details (shown on the event page — the story, what children will do, who it's for)", type: "textarea", wide: true },
    { key: "image", label: "Main flyer or artwork (shown in a circle)", type: "media" },
    { key: "logo", label: "Event logo or badge (optional — used in the circle instead of the flyer)", type: "media" },
    { key: "color", label: "Ring colour", type: "color" },
    { key: "people", label: "People & programme", type: "heading" },
    { key: "hosts", label: "Hosts (name, role and an optional photo)", type: "people", wide: true },
    { key: "speakers", label: "Speakers & special guests (name, role and an optional photo)", type: "people", wide: true },
    { key: "activities", label: "Programme (one per line: 10:00 — Opening worship)", type: "lines", wide: true },
    { key: "reg", label: "Registration", type: "heading" },
    { key: "registerUrl", label: "Registration link (optional)", type: "text", wide: true },
    { key: "registerInfo", label: "Registration & practical info (cost, ages, what to bring…)", type: "textarea", wide: true },
    { key: "mediaH", label: "Media", type: "heading", help: "Shown in the event's Flyers, Videos and Downloads sections. Uploads up to 50 MB each; for long videos paste a YouTube link instead." },
    { key: "flyers", label: "Flyers & promotional pictures", type: "imageList", wide: true },
    { key: "videos", label: "Promotional videos (upload, or paste YouTube / Vimeo links)", type: "videoList", wide: true },
    { key: "documents", label: "Downloads (PDF programme, consent form, information pack…)", type: "resources", wide: true },
  ],
  gallery: [
    { key: "title", label: "Album title", type: "text", required: true, wide: true },
    { key: "category", label: "Event category (e.g. Children Harvest, Camping) — shown in the gallery's category menu", type: "text" },
    { key: "eventId", label: "Linked event (optional — helps visitors find these photos by searching the event)", type: "ref", source: "events", wide: true },
    { key: "date", label: "Month (YYYY-MM)", type: "text" },
    { key: "featured", label: "Show on the home page", type: "select", options: ["yes", "no"] },
    { key: "order", label: "Display order", type: "number" },
    { key: "cover", label: "Cover photo", type: "media" },
    { key: "description", label: "Description", type: "textarea", wide: true },
    { key: "media", label: "Photos & videos (group photos only, with consent) — add a caption to make a photo searchable", type: "mediaList", wide: true },
  ],
  faqs: [
    { key: "question", label: "Question", type: "text", required: true, wide: true },
    { key: "category", label: "Topic", type: "select", options: ["Visiting", "Classes", "Safety", "Parents"] },
    { key: "order", label: "Display order", type: "number" },
    { key: "answer", label: "Answer", type: "textarea", required: true, wide: true },
  ],
  milestones: [
    { key: "kind", label: "Show as", type: "select", options: ["milestone", "achievement"], help: "Milestones appear on the timeline; achievements in the highlights grid." },
    { key: "year", label: "Year", type: "text" },
    { key: "title", label: "Title", type: "text", required: true },
    { key: "stat", label: "Big number (achievements, e.g. 1,200+)", type: "text" },
    { key: "order", label: "Display order", type: "number" },
    { key: "image", label: "Main photo", type: "media" },
    { key: "images", label: "More photos", type: "imageList", wide: true },
    { key: "description", label: "Description", type: "textarea", wide: true },
  ],
  heroes: [
    { key: "page", label: "Page", type: "text", required: true, help: "Which page this hero belongs to (the item id is the page key, e.g. about, events, gallery)." },
    { key: "style", label: "Layout (not used at the moment)", type: "select", options: ["poster", "scatter", "strip", "plain"], help: "Since December 2026 every page hero shows its own interactive 3D picture instead of photos, so this setting has no effect. It's kept so older content stays valid." },
    { key: "eyebrow", label: "Small label above the title", type: "text" },
    { key: "title", label: "Title (wrap a word in *stars* to highlight it)", type: "text", required: true, wide: true },
    { key: "intro", label: "Intro", type: "textarea", wide: true },
    { key: "image", label: "Main photo (not shown at the moment)", type: "media", help: "Heroes now show each page's 3D picture. Photos saved here are kept but don't appear on the page." },
    { key: "images", label: "More photos (not shown at the moment)", type: "imageList", wide: true },
    { key: "world3d", label: "3D world", type: "select", options: ["on", "off"], help: "off shows the still sticker picture instead (also what visitors see when their device can't run 3D)" },
    { key: "worldGrab", label: "Visitors can pick up, move and drop the pieces", type: "select", options: ["yes", "no"], help: "no = they can still spin the world and tap pieces to make them bounce" },
    { key: "worldPhones", label: "3D world on phones", type: "select", options: ["3d", "still"] },
    { key: "worldScale", label: "3D world size (%)", type: "number", help: "60–130. 100 = normal." },
  ],
  units: [
    { key: "title", label: "Unit title", type: "text", required: true },
    { key: "icon", label: "Icon (emoji)", type: "text" },
    { key: "color", label: "Colour", type: "color" },
    { key: "testament", label: "Testament", type: "select", options: ["OT", "NT", "Both"] },
    { key: "order", label: "Order on the path", type: "number" },
    { key: "stories", label: "Stories in this unit (exact story names, one per line; empty = whole testament)", type: "lines", wide: true },
    { key: "description", label: "Description", type: "textarea", wide: true },
  ],
  questions: [
    { key: "question", label: "Question", type: "text", required: true, wide: true },
    { key: "options", label: "Answer options", type: "options", wide: true },
    { key: "story", label: "Story", type: "text", required: true },
    { key: "ref", label: "Bible reference", type: "text" },
    { key: "testament", label: "Testament", type: "select", options: ["OT", "NT"] },
    { key: "difficulty", label: "Level", type: "select", options: ["easy", "medium", "hard", "expert"] },
    { key: "explain", label: "Explanation shown after answering (say why the answer is right + verse)", type: "textarea", wide: true },
  ],
  videos: [
    { key: "title", label: "Video title", type: "text", required: true, wide: true },
    { key: "url", label: "Video (YouTube or Vimeo link, or upload a file)", type: "video", required: true, wide: true },
    { key: "description", label: "Short description for families", type: "textarea", wide: true },
    { key: "story", label: "Bible story", type: "text" },
    { key: "ref", label: "Bible passage", type: "text" },
    { key: "testament", label: "Testament", type: "select", options: ["OT", "NT"] },
    { key: "ageGroup", label: "Who it's for", type: "select", options: ["all", "littles", "explorers", "champions"], help: "littles = 3–6 · explorers = 7–9 · champions = 10–13" },
    { key: "minutes", label: "Length (minutes)", type: "number" },
    { key: "poster", label: "Cover picture (optional — YouTube videos use their own)", type: "media" },
    { key: "order", label: "Display order", type: "number" },
    { key: "_h_quiz", label: "Questions about this video", type: "heading" },
    { key: "summary", label: "Summary or transcript (teachers only — used to draft questions, never shown on the website)", type: "textarea", wide: true, help: "Paste what happens in the video. The more detail, the better the drafted questions." },
    { key: "_quiz", label: "Video quiz", type: "videoQuiz", wide: true },
  ],
  mascots: [
    { key: "name", label: "Mascot name", type: "text", required: true },
    { key: "kind", label: "Character", type: "select", options: ["lamb", "lion", "owl", "bear", "dove", "fox", "bird", "fish", "bee", "bunny", "turtle", "whale", "giraffe", "monkey", "zebra", "kangaroo", "crow", "crocodile", "parrot"] },
    { key: "emoji", label: "Emoji (used on the leaderboard)", type: "text", help: "Paste an emoji, e.g. 🦁" },
    { key: "color", label: "Body colour", type: "color" },
    { key: "accent", label: "Belly & details colour", type: "color" },
    { key: "catchphrase", label: "Catchphrase when cheering", type: "text" },
    { key: "unlockXp", label: "Unlocks at XP (0 = available to everyone)", type: "number" },
    { key: "description", label: "Description", type: "textarea", wide: true },
    { key: "imageIdle", label: "Custom artwork — normal (optional; replaces the drawn character)", type: "media", accept: "image/*" },
    { key: "imageHappy", label: "Custom artwork — happy / correct", type: "media", accept: "image/*" },
    { key: "imageSad", label: "Custom artwork — sad / wrong", type: "media", accept: "image/*" },
    { key: "imageCheer", label: "Custom artwork — celebrating", type: "media", accept: "image/*" },
    { key: "imageThink", label: "Custom artwork — thinking", type: "media", accept: "image/*" },
    { key: "motion3d", label: "3D — how lively", type: "select", options: ["lively", "calm"], help: "lively: breathes, looks around, wags and reacts with big moves · calm: smaller, slower moves" },
    { key: "drag3d", label: "3D — children can pick it up, drop it and spin it", type: "select", options: ["yes", "no"], help: "On the big mascot in the games. Small tiles only react to a tap." },
    { key: "scale3d", label: "3D — size in its frame (%)", type: "number", help: "60–140. 100 = fits the frame." },
    { key: "model3d", label: "3D — your own model (.glb, optional)", type: "media", accept: ".glb,model/gltf-binary", help: "Replaces the built-in 3D character. Animations named idle, happy, sad, cheer, think or wave play with the matching mood. Max 50 MB; keep it under 3 MB so it loads fast on phones." },
  ],
  blocks: [
    { key: "title", label: "Block name (only admins see this)", type: "text", required: true },
    { key: "type", label: "Block type", type: "select", options: ["text", "imageText", "cta", "cards", "buttons", "video", "embed", "gallery", "social", "spacer"], help: "text = heading + paragraphs · imageText = picture beside text · cta = coloured banner with buttons · cards = grid of cards · video = YouTube/Vimeo/upload · embed = map, form, social post or any https page · gallery = photo grid · social = your social links · spacer = empty gap" },
    { key: "eyebrow", label: "Small label above the heading", type: "text" },
    { key: "heading", label: "Heading", type: "text" },
    { key: "body", label: "Text (new line = new paragraph; **bold**, [link](https://…))", type: "textarea", wide: true },
    { key: "image", label: "Image (imageText / cta background)", type: "media" },
    { key: "imageSide", label: "Image side", type: "select", options: ["right", "left"] },
    { key: "images", label: "Photos (gallery)", type: "imageList", wide: true },
    { key: "videoUrl", label: "Video (YouTube, Vimeo or upload)", type: "video", wide: true },
    { key: "embedUrl", label: "Embed link (Google Maps, Facebook page, Instagram/TikTok post, Google Form, any https page)", type: "text", wide: true },
    { key: "buttons", label: "Buttons — one per line: Label|Link|style (primary, ghost, dark or sun)", type: "lines", wide: true },
    { key: "items", label: "Cards — one per line: Title|Text|Image link|Card link", type: "lines", wide: true },
    { key: "background", label: "Background", type: "select", options: ["white", "paper", "brand", "dark", "sun"] },
    { key: "align", label: "Text alignment", type: "select", options: ["left", "center"] },
  ],
  custompages: [
    { key: "title", label: "Page title", type: "text", required: true },
    { key: "slug", label: "Web address name (letters, numbers, dashes)", type: "text", required: true, help: "The page lives at /p/?s=this-name. Add it to the menu under Navigation." },
    { key: "eyebrow", label: "Small label above the title", type: "text" },
    { key: "intro", label: "Intro text", type: "textarea", wide: true },
    { key: "heroImage", label: "Hero image (optional)", type: "media" },
    { key: "blocks", label: "Blocks on this page (in order) — create them under Blocks", type: "orderedRefs", source: "blocks", wide: true },
    { key: "seoDescription", label: "Search engine description", type: "text", wide: true },
  ],
  products: [
    { key: "name", label: "Product name", type: "text", required: true, wide: true },
    { key: "category", label: "Category (shop filter)", type: "select", options: ["tee", "hoodie", "longsleeve", "cap", "accessory", "souvenir", "other"], help: "tee = T-shirts · hoodie = Hoodies · longsleeve = Long sleeves · cap = Caps · accessory = Accessories (bags, totes, bands…) · souvenir = Souvenirs (mugs, bookmarks…) · other = Other items" },
    { key: "price", label: "Price customers pay (the sale price when on sale)", type: "number" },
    { key: "compareAtPrice", label: "Was price / original price (on sale only)", type: "number", help: "Higher than Price = the card shows the original crossed out and a −% label." },
    { key: "availability", label: "Availability", type: "select", options: ["available", "sale", "sold"], help: "sold = Sold ribbon and ordering closed (stock numbers are kept) · sale = shows the was-price. The buttons above do the same and fill the prices for you." },
    { key: "promoLabel", label: "Promo label on the card (optional)", type: "text", help: "e.g. Christmas offer, Back to school. Empty = −20% style label when on sale." },
    { key: "currency", label: "Currency", type: "select", options: ["GHS", "GBP", "USD"] },
    { key: "order", label: "Display order", type: "number" },
    { key: "description", label: "Description", type: "textarea", wide: true },
    { key: "frontPrint", label: "Front print text (new line = new line)", type: "textarea" },
    { key: "backPrint", label: "Back print text", type: "textarea" },
    { key: "colorways", label: "Colour variants (tags)", type: "colorways", wide: true },
    { key: "photoZoom", label: "Photo framing — size (%)", type: "number", help: "100 = as photographed. Raise it (e.g. 110–125) to make a small garment fill its card like the others; every card, the product view and the showcase use it." },
    { key: "photoAlign", label: "Photo framing — position", type: "select", options: ["center", "top", "bottom"], help: "Which part of the photo to keep in view when it is cropped or enlarged." },
    { key: "sizes", label: "Sizes (one per line)", type: "lines", help: "S, M, L, XL show as Small, Medium, Large, Extra Large; 7-8 shows as Age 7–8; anything else is shown as typed." },
    { key: "stock", label: "Stock per size", type: "stock", help: "Goes down automatically when someone orders, and back up if an order is cancelled or a payment isn't finished within 45 minutes." },
    { key: "badge", label: "Badge", type: "select", options: ["", "New", "Bestseller", "Limited", "Sale"] },
    { key: "material", label: "Material (e.g. 100% cotton, 220gsm)", type: "text", wide: true },
    { key: "care", label: "Care instructions", type: "text", wide: true },
    { key: "photos", label: "Product & lifestyle photos (shown in the product gallery)", type: "imageList", wide: true },
    { key: "frontImage", label: "Base photo — front (optional; a white garment on a transparent PNG, recoloured automatically)", type: "media", help: "If set, the photo is shown and tinted live to each colour. Leave empty to use the illustrated garment." },
    { key: "backImage", label: "Base photo — back (optional)", type: "media" },
  ],
};

void STATUS_HELP;

export function blank(col: CollectionName, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const base: Record<string, unknown> = { status: "draft" };
  const today = new Date().toISOString().slice(0, 10);
  const B: Partial<Record<CollectionName, Record<string, unknown>>> = {
    resources: { title: "", category: "Lesson materials", visibility: "public", file: "", fileName: "", fileType: "", fileSize: 0, url: "", description: "", tags: [], classIds: [], date: today, thumb: "", featured: "no", order: 99 },
    lessons: { title: "", classId: "", slug: "", lessonDate: today, bibleRef: "", topic: "", objective: "", objectives: [], mainThrust: "", content: "", hymns: [], storyVideoUrl: "", memoryVerse: "", memoryRef: "", story: "", discussion: [], activityTitle: "", activitySteps: [], prayer: "", bannerUrl: "", flyerUrl: "", introVideoUrl: "", storyMedia: [], resources: [{ label: "Take-home sheet", url: "#print", kind: "worksheet" }] },
    classes: { name: "", group: "primary", number: 1, ageRange: "", room: "", schedule: "Sundays 9:00 – 10:45 am", teacherIds: [], color: "#2563EB", order: 99, description: "" },
    questions: { question: "", answer: "", options: ["", "", "", ""], story: "", ref: "", testament: "OT", difficulty: "easy", explain: "" },
    units: { title: "", icon: "⭐", color: "#2563EB", testament: "OT", stories: [], order: 99, description: "" },
    mascots: { name: "", kind: "lamb", emoji: "🐑", color: "#F8FAFC", accent: "#FBCFE8", catchphrase: "Well done!", unlockXp: 0, description: "", imageIdle: "", imageHappy: "", imageSad: "", imageCheer: "", imageThink: "", motion3d: "lively", drag3d: "yes", scale3d: 100, model3d: "" },
    teachers: { name: "", role: "", team: "primary", classIds: [], since: String(new Date().getFullYear()), bio: "", highlights: ["Safeguarding trained & checked"], photo: "", quote: "", order: 99 },
    heroes: { page: "", style: "poster", eyebrow: "", title: "", intro: "", image: "", images: [], ctaLabel: "", ctaUrl: "", cta2Label: "", cta2Url: "" },
    posts: { kind: "news", authorId: "", date: today, pinned: "no", body: "", verse: "", verseRef: "", eventId: "", images: [], videoUrl: "", audioUrl: "", reactions: {} },
    events: { title: "", date: today, startTime: "09:00", endTime: "", location: "", description: "", image: "", logo: "", color: "#2563EB", category: "Special days", registerUrl: "" },
    gallery: { title: "", category: "", date: today.slice(0, 7), featured: "no", order: 99, cover: "", description: "", media: [] },
    faqs: { question: "", answer: "", category: "Visiting", order: 99 },
    videos: { title: "", url: "", description: "", story: "", ref: "", testament: "NT", ageGroup: "all", minutes: 0, poster: "", summary: "", order: 99 },
    blocks: { title: "", type: "text", eyebrow: "", heading: "", body: "", image: "", imageSide: "right", images: [], videoUrl: "", embedUrl: "", buttons: [], items: [], background: "white", align: "left" },
    custompages: { title: "", slug: "", eyebrow: "", intro: "", heroImage: "", blocks: [], seoDescription: "" },
    milestones: { kind: "milestone", year: String(new Date().getFullYear()), title: "", description: "", image: "", images: [], stat: "", order: 99 },
    products: {
      name: "", category: "tee", price: 0, currency: "GHS", order: 99, description: "", frontPrint: "", backPrint: "",
      colorways: [{ name: "White", hex: "#F8F8F8", printHex: "#111111", tagHex: "#F8F8F8" }],
      sizes: ["S", "M", "L", "XL"], stock: { S: 0, M: 0, L: 0, XL: 0 }, frontImage: "", backImage: "", photos: [], badge: "New", material: "100% cotton", care: "Machine wash cold, inside out",
    },
  };
  return { ...base, ...(B[col] ?? {}), ...extra };
}

export function titleOf(col: CollectionName, d: Record<string, unknown>) {
  if (col === "settings") return "Site settings & page text";
  if (col === "milestones") return `${d.kind === "achievement" ? `🏆 ${d.stat ?? ""}` : d.year ?? ""} — ${d.title ?? ""}`;
  if (col === "heroes") return `${d.page || d.id}: ${String(d.title ?? "").replace(/\*/g, "")}`;
  if (col === "posts") return clip(String(d.body ?? ""), 60) || "New post";
  if (col === "blocks") return String(d.title ?? d.heading ?? "Untitled block");
  return String(d.title ?? d.name ?? d.question ?? d.id ?? "Untitled");
}
