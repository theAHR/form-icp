import { cp } from "node:fs/promises";
await cp(".next/static", ".next/standalone/.next/static", { recursive: true });
await cp("public", ".next/standalone/public", { recursive: true });
await cp("card-front.png", ".next/standalone/card-front.png");
await cp("card-back.png", ".next/standalone/card-back.png");
await cp("assets/cards", ".next/standalone/assets/cards", { recursive: true });
