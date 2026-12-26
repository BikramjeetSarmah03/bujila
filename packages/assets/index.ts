export const BUJILA_ASSET_PATHS = {
  brand: {
    logo: "./brand/bujila-logo.jpg",
    wordmark: "./brand/bujila-wordmark.png",
    wordmarkRaw: "./brand/bujilo-wordmark.jpg",
    icon1024: "./brand/icon-1024.png",
    splashIcon: "./brand/splash-icon.png",
    favicon64: "./brand/favicon-64.png",
  },
  guru: {
    hero: "./mascot/bujila/bujila-hero.png",
    posesSheet: "./mascot/bujila/bujila-poses-sheet.png",
    expressionsSheet: "./mascot/bujila/bujila-expressions-sheet.png",
    mouthSprites: "./mascot/bujila/bujila-mouth-sprites.png",
    rigParts: "./mascot/bujila/bujila-rig-parts.png",
    poses: {
      teachingChalk: "./mascot/bujila/poses/bujila-teaching-chalk.png",
      waving: "./mascot/bujila/poses/bujila-waving.png",
      speaking: "./mascot/bujila/poses/bujila-speaking.png",
      pointing: "./mascot/bujila/poses/bujila-pointing.png",
      thinking: "./mascot/bujila/poses/bujila-thinking.png",
      celebrating: "./mascot/bujila/poses/bujila-celebrating.png",
      welcoming: "./mascot/bujila/poses/bujila-welcoming.png",
      curious: "./mascot/bujila/poses/bujila-curious.png",
    },
  },
  gifs: {
    expressionsLoop: "./gifs/bujila-expressions-loop.gif",
    speakingLoop: "./gifs/bujila-speaking-loop.gif",
    posesLoop: "./gifs/bujila-poses-loop.gif",
  },
} as const;

export type BujilaPoseKey = keyof typeof BUJILA_ASSET_PATHS.guru.poses;
