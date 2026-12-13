// Deepseam — attack tokens (enemy-ai-combat skill). Only holders may enter ATTACK,
// so at most `max` enemies strike at once; the rest strafe and wait their turn.

export class TokenManager {
  constructor(max = 2) { this.max = max; this.holders = new Set(); }
  request(enemy) {
    if (this.holders.has(enemy)) return true;
    if (this.holders.size >= this.max) return false;
    this.holders.add(enemy);
    return true;
  }
  release(enemy) { this.holders.delete(enemy); }
  has(enemy) { return this.holders.has(enemy); }
}

export const attackTokens = new TokenManager(2);
