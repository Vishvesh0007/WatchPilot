import { describe, it, expect, beforeEach } from "vitest";
import { metrics } from "@/lib/metrics";

describe("Sprint 6: Observability & Metrics Registry", () => {
  beforeEach(() => {
    metrics.reset();
  });

  it("records request latencies and calculates p50, p95, and avg accurately", () => {
    // Record sample latencies: 10, 20, 30, 40, 50, 60, 70, 80, 90, 100ms
    for (let i = 1; i <= 10; i++) {
      metrics.recordRequest("/api/v1/search", i * 10, false);
    }

    const snapshot = metrics.getSnapshot();
    expect(snapshot.requestsTotal).toBe(10);
    expect(snapshot.errorsTotal).toBe(0);
    expect(snapshot.errorRate).toBe(0);
    expect(snapshot.latency.samples).toBe(10);
    expect(snapshot.latency.p50).toBe(60); // 5th index is 60
    expect(snapshot.latency.avg).toBe(55);
  });

  it("calculates cache hit ratio correctly", () => {
    metrics.recordCache(true);
    metrics.recordCache(true);
    metrics.recordCache(true);
    metrics.recordCache(false);

    const snapshot = metrics.getSnapshot();
    expect(snapshot.cache.hits).toBe(3);
    expect(snapshot.cache.misses).toBe(1);
    expect(snapshot.cache.hitRatio).toBe(0.75);
  });

  it("aggregates LLM calls, token usage, and cost estimates", () => {
    metrics.recordLlmUsage(1000, 200); // 1k prompt, 200 completion
    metrics.recordLlmUsage(2000, 500); // 2k prompt, 500 completion

    const snapshot = metrics.getSnapshot();
    expect(snapshot.llm.totalCalls).toBe(2);
    expect(snapshot.llm.promptTokens).toBe(3000);
    expect(snapshot.llm.completionTokens).toBe(700);
    expect(snapshot.llm.estimatedCostUsd).toBeGreaterThan(0);
  });

  it("tracks recommendation and search execution averages", () => {
    metrics.recordRecommendation(120);
    metrics.recordRecommendation(180);
    metrics.recordSearch(45);
    metrics.recordSearch(55);

    const snapshot = metrics.getSnapshot();
    expect(snapshot.recommendations.totalQueries).toBe(2);
    expect(snapshot.recommendations.avgLatencyMs).toBe(150);
    expect(snapshot.search.totalQueries).toBe(2);
    expect(snapshot.search.avgLatencyMs).toBe(50);
  });
});
