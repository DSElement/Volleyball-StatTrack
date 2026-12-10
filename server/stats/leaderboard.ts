export type SortBy = "winRate" | "teamPoints" | "played" | "longestWinStreak" | "longestLossStreak";
export type Order = "desc" | "asc";

// One row per (player, finished match), oldest match first: streaks depend on the order.
export type PlayerMatch = {
  playerId: number;
  name: string;
  won: boolean;
  teamScore: number;
};

export type LeaderboardRow = {
  rank: number;
  id: number;
  name: string;
  played: number;
  wins: number;
  winRate: number; // 0..1
  teamPoints: number;
  streak: string; // current streak: "W3" = 3 wins in a row, "L2" = 2 losses
  longestWinStreak: number;
  longestLossStreak: number;
};

export function buildLeaderboard(rows: PlayerMatch[], sortBy: SortBy, order: Order, minMatches: number): LeaderboardRow[] {
  const byPlayer = new Map<number, Omit<LeaderboardRow, "rank" | "winRate" | "streak"> & { streak: number }>();
  for (const r of rows) {
    let p = byPlayer.get(r.playerId);
    if (!p) {
      p = { id: r.playerId, name: r.name, played: 0, wins: 0, teamPoints: 0, streak: 0, longestWinStreak: 0, longestLossStreak: 0 };
      byPlayer.set(r.playerId, p);
    }
    p.played++;
    if (r.won) p.wins++;
    p.teamPoints += r.teamScore;
    // positive = wins in a row, negative = losses in a row
    p.streak = r.won ? Math.max(p.streak, 0) + 1 : Math.min(p.streak, 0) - 1;
    p.longestWinStreak = Math.max(p.longestWinStreak, p.streak);
    p.longestLossStreak = Math.max(p.longestLossStreak, -p.streak);
  }

  let players = [...byPlayer.values()].map((p) => ({ ...p, winRate: p.wins / p.played }));
  if (sortBy === "winRate") players = players.filter((p) => p.played >= minMatches);

  const direction = order === "desc" ? 1 : -1;
  players.sort((a, b) => direction * (b[sortBy] - a[sortBy]) || b.played - a.played || a.name.localeCompare(b.name));

  // Equal values share a rank: 1, 2, 2, 4
  let rank = 0;
  return players.map((p, i) => {
    if (i === 0 || p[sortBy] !== players[i - 1][sortBy]) rank = i + 1;
    return { ...p, rank, streak: p.streak > 0 ? `W${p.streak}` : `L${-p.streak}` };
  });
}
