import Fastify from "fastify";
import { leaderboardRoutes } from "./routes/leaderboard.ts";

const app = Fastify({ logger: true });

app.get("/health", async () => {
  return { ok: true };
});

app.register(leaderboardRoutes);

await app.listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
