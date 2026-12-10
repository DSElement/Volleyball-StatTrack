import type { FastifyInstance } from "fastify";
import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { matches, matchPlayers, players, sessions } from "../db/schema.ts";
import { buildLeaderboard, type Order, type SortBy } from "../stats/leaderboard.ts";

type Period = "week" | "month" | "all";

type LeaderboardQuery = {
  sort: SortBy;
  order: Order;
  period?: Period;
  from?: string; // YYYY-MM-DD, custom range instead of a period
  to?: string;
  target?: 15 | 25; // omitted = all targets
  minMatches?: number; // only used when sorting by win rate
};

// A short period has few matches, so its default minimum is lower.
const DEFAULT_MIN_MATCHES = { week: 3, month: 5, all: 8, custom: 1 };

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function leaderboardRoutes(app: FastifyInstance) {
  app.get<{ Querystring: LeaderboardQuery }>(
    "/leaderboard",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            sort: { enum: ["winRate", "teamPoints", "played", "longestWinStreak", "longestLossStreak"], default: "winRate" },
            order: { enum: ["desc", "asc"], default: "desc" },
            period: { enum: ["week", "month", "all"] },
            from: { type: "string", format: "date" },
            to: { type: "string", format: "date" },
            target: { type: "integer", enum: [15, 25] },
            minMatches: { type: "integer", minimum: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      const { sort, order, period, target } = request.query;
      const custom = request.query.from !== undefined || request.query.to !== undefined;
      if (custom && period !== undefined) {
        return reply.code(400).send({ error: "Use either period or from/to, not both." });
      }

      // Rolling windows that include today: last 7 days, last 30 days.
      let from = request.query.from;
      const to = request.query.to;
      if (period === "week") from = daysAgo(6);
      if (period === "month") from = daysAgo(29);
      if (from !== undefined && to !== undefined && from > to) {
        return reply.code(400).send({ error: "from must be on or before to." });
      }
      const minMatches = request.query.minMatches ?? DEFAULT_MIN_MATCHES[custom ? "custom" : (period ?? "all")];

      const rows = await db
        .select({
          playerId: players.id,
          name: players.name,
          won: sql<boolean>`(${matchPlayers.side} = 'A') = (${matches.scoreA} > ${matches.scoreB})`,
          teamScore: sql<number>`case when ${matchPlayers.side} = 'A' then ${matches.scoreA} else ${matches.scoreB} end`,
        })
        .from(matchPlayers)
        .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
        .innerJoin(sessions, eq(matches.sessionId, sessions.id))
        .innerJoin(players, eq(matchPlayers.playerId, players.id)) // drops unknown players
        .where(
          and(
            eq(matches.status, "finished"),
            from !== undefined ? gte(sessions.date, from) : undefined,
            to !== undefined ? lte(sessions.date, to) : undefined,
            target !== undefined ? eq(matches.target, target) : undefined,
          ),
        )
        // oldest first, so the streak ends on the latest match
        .orderBy(asc(sessions.date), asc(sessions.startTime), asc(sessions.id), asc(matches.playOrder));

      return {
        sort,
        order,
        from: from ?? null,
        to: to ?? null,
        target: target ?? null,
        minMatches: sort === "winRate" ? minMatches : null,
        players: buildLeaderboard(rows, sort, order, minMatches),
      };
    },
  );
}
