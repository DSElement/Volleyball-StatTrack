import { sql } from "drizzle-orm";
import {
  pgTable,
  integer,
  text,
  date,
  time,
  unique,
  check,
} from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
});

export const sessions = pgTable("sessions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  date: date("date").notNull(),
  startTime: time("start_time"),
});

export const matches = pgTable(
  "matches",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id),
    playOrder: integer("play_order").notNull(),
    target: integer("target").notNull(),
    scoreA: integer("score_a"),
    scoreB: integer("score_b"),
    status: text("status").notNull(),
    teamA: text("team_a"),
    teamB: text("team_b"),
  },
  (t) => [
    unique("matches_session_play_order_unique").on(t.sessionId, t.playOrder),

    check("matches_play_order_valid", sql`${t.playOrder} >= 1`),
    check("matches_target_valid", sql`${t.target} in (15, 25)`),
    check("matches_score_valid", sql`${t.scoreA} >= 0 and ${t.scoreB} >= 0`),
    check(
      "matches_status_valid",
      sql`${t.status} in ('finished', 'unfinished')`,
    ),
    check(
      "matches_finished_has_scores",
      sql`${t.status} <> 'finished' or (${t.scoreA} is not null and ${t.scoreB} is not null)`,
    ),
  ],
);

export const matchPlayers = pgTable(
  "match_players",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id),
    playerId: integer("player_id").references(() => players.id),
    side: text("side").notNull(),
  },
  (t) => [
    unique("match_players_match_player_unique").on(t.matchId, t.playerId),
    check("match_players_side_valid", sql`${t.side} in ('A', 'B')`),
  ],
);
