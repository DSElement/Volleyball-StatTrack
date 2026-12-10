import { readFile } from "node:fs/promises";
import { db } from "../db/index.ts";
import { matches, matchPlayers, players, sessions } from "../db/schema.ts";

type HistoryMatch = {
  target: number;
  status: "finished" | "unfinished";
  scoreA: number | null;
  scoreB: number | null;
  teamA: string;
  teamB: string;
  sideA: (string | null)[]; // null = someone played but their name wasn't recorded
  sideB: (string | null)[];
};
type HistorySession = { date: string; matches: HistoryMatch[] };

function isValidFinalScore(target: number, a: number, b: number): boolean {
  const winner = Math.max(a, b);
  const margin = Math.abs(a - b);
  return winner >= target && margin >= 2 && (winner === target || margin === 2);
}

const history: HistorySession[] = JSON.parse(
  await readFile(new URL("../data/history.json", import.meta.url), "utf8"),
);

for (const session of history) {
  session.matches.forEach((m, i) => {
    if (m.status !== "finished") return;
    if (
      m.scoreA === null ||
      m.scoreB === null ||
      !isValidFinalScore(m.target, m.scoreA, m.scoreB)
    ) {
      throw new Error(
        `${session.date}, match ${i + 1}: invalid final score ${m.scoreA}-${m.scoreB} (to ${m.target})`,
      );
    }
  });
}

await db.transaction(async (tx) => {
  const existing = await tx.select({ id: sessions.id }).from(sessions).limit(1);
  if (existing.length > 0)
    throw new Error("Database already has sessions; refusing to import twice.");

  const names = new Set<string>();
  for (const session of history) {
    for (const m of session.matches) {
      for (const name of [...m.sideA, ...m.sideB])
        if (name !== null) names.add(name);
    }
  }
  const insertedPlayers = await tx
    .insert(players)
    .values([...names].map((name) => ({ name })))
    .returning({ id: players.id, name: players.name });
  const playerIds = new Map(insertedPlayers.map((p) => [p.name, p.id]));

  for (const session of history) {
    const [{ id: sessionId }] = await tx
      .insert(sessions)
      .values({ date: session.date })
      .returning({ id: sessions.id });

    for (const [i, m] of session.matches.entries()) {
      const [{ id: matchId }] = await tx
        .insert(matches)
        .values({
          sessionId,
          playOrder: i + 1,
          target: m.target,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          status: m.status,
          teamA: m.teamA,
          teamB: m.teamB,
        })
        .returning({ id: matches.id });

      function toRow(side: "A" | "B") {
        return function (name: string | null) {
          return {
            matchId: matchId,
            playerId: name === null ? null : playerIds.get(name)!,
            side: side,
          };
        };
      }
      await tx
        .insert(matchPlayers)
        .values([...m.sideA.map(toRow("A")), ...m.sideB.map(toRow("B"))]);
    }
  }

  const matchCount = history.reduce((sum, s) => sum + s.matches.length, 0);
  console.log(
    `Imported ${names.size} players, ${history.length} sessions, ${matchCount} matches.`,
  );
});

await db.$client.end();
