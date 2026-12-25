# `@bujila/assets`

Shared media assets for **Bujila** (`apps/platform` & `apps/admin`).

## Structure
- `mascot/bujila/`
  - `bujila-hero.png` — Default full-body Guru owl holding chalk
  - `bujila-poses-sheet.png` — 4×2 sprite sheet of 8 Guru poses
  - `bujila-expressions-sheet.png` — 3×2 facial expression sheet
  - `bujila-mouth-sprites.png` — 5-frame lip-sync mouth shapes
  - `bujila-rig-parts.png` — Separated 2D rig parts (head, body, wings, gamosa scarf, chalk)
  - `poses/` — Individual sliced pose PNGs (`bujila-teaching-chalk.png`, `bujila-waving.png`, `bujila-speaking.png`, `bujila-pointing.png`, `bujila-thinking.png`, `bujila-celebrating.png`, `bujila-welcoming.png`, `bujila-curious.png`)
- `mascot/pip/` — Reserved for Pip classmate assets
- `gifs/`
  - `bujila-expressions-loop.gif`
  - `bujila-speaking-loop.gif`
  - `bujila-poses-loop.gif`
- `illustrations/` — Course thumbnails, chapter banners, and badges

## Usage in React Native (`apps/platform`)
```tsx
import { Image } from "react-native";
<Image source={require("@bujila/assets/mascot/bujila/poses/bujila-speaking.png")} />
```
