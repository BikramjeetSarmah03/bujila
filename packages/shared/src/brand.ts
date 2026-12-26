export const BRAND = {
  appName: "Bujila",
  tagline: "Learn aloud. Teach Pip. Remember forever.",
  teacherName: "Bujila",
  classmateName: "Pip",
  supportEmail: "safety@bujila.in",
} as const;

export const SUPPORTED_LANGUAGES = [
  { code: "en-IN", label: "English (India)", nativeLabel: "English" },
  { code: "hi-IN", label: "Hindi / Hinglish", nativeLabel: "हिन्दी" },
  { code: "as-IN", label: "Assamese", nativeLabel: "অসমীয়া" },
  { code: "bn-IN", label: "Bengali", nativeLabel: "বাংলা" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "Malayalam", nativeLabel: "മലയാളം" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी" },
  { code: "gu-IN", label: "Gujarati", nativeLabel: "ગુજરાતી" },
  { code: "pa-IN", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ" },
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const SUPPORTED_BOARDS = [
  "CBSE",
  "ICSE",
  "SEBA",
  "State Board",
] as const;
export type SupportedBoard = (typeof SUPPORTED_BOARDS)[number];

export const SUPPORTED_CLASSES = [6, 7, 8] as const;
export type SupportedClass = (typeof SUPPORTED_CLASSES)[number];
