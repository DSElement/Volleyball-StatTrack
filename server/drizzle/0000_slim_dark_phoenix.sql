CREATE TABLE "match_players" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "match_players_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"match_id" integer NOT NULL,
	"player_id" integer,
	"side" text NOT NULL,
	CONSTRAINT "match_players_match_player_unique" UNIQUE("match_id","player_id"),
	CONSTRAINT "match_players_side_valid" CHECK ("match_players"."side" in ('A', 'B'))
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "matches_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"session_id" integer NOT NULL,
	"play_order" integer NOT NULL,
	"target" integer NOT NULL,
	"score_a" integer,
	"score_b" integer,
	"status" text NOT NULL,
	CONSTRAINT "matches_session_play_order_unique" UNIQUE("session_id","play_order"),
	CONSTRAINT "matches_play_order_valid" CHECK ("matches"."play_order" >= 1),
	CONSTRAINT "matches_target_valid" CHECK ("matches"."target" in (15, 25)),
	CONSTRAINT "matches_score_valid" CHECK ("matches"."score_a" >= 0 and "matches"."score_b" >= 0),
	CONSTRAINT "matches_status_valid" CHECK ("matches"."status" in ('finished', 'unfinished')),
	CONSTRAINT "matches_finished_has_scores" CHECK ("matches"."status" <> 'finished' or ("matches"."score_a" is not null and "matches"."score_b" is not null))
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "players_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sessions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"date" date NOT NULL,
	"start_time" time
);
--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE no action ON UPDATE no action;