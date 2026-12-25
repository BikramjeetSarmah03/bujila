import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./env.js";

if (process.env.NODE_ENV !== "test") {
  serve(
    {
      fetch: app.fetch,
      port: env.PORT,
      hostname: "0.0.0.0",
    },
    (info) => {
      console.log(`Bujila Hono API listening on http://localhost:${info.port}`);
    },
  );
}

// Cloudflare Workers / Edge-compatible default export
export default app;
