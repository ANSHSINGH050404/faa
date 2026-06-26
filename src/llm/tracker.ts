import type { TokenUsage } from "./types";

export class TokenTracker {
  private total: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  private callCount = 0;

  add(usage: TokenUsage): void {
    this.total.promptTokens += usage.promptTokens;
    this.total.completionTokens += usage.completionTokens;
    this.total.totalTokens += usage.totalTokens;
    this.callCount++;
  }

  report(): { total: TokenUsage; callCount: number } {
    return { total: { ...this.total }, callCount: this.callCount };
  }

  reset(): void {
    this.total = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    this.callCount = 0;
  }
}
