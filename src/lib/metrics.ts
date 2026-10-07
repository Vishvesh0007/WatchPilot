/**
 * Lightweight in-memory & cached metrics tracker for WatchPilot observability.
 * Tracks endpoint latencies, cache ratios, error rates, and LLM token usage/costs.
 */

interface LatencyRecord {
  timestamp: number;
  durationMs: number;
  endpoint: string;
}

interface MetricsState {
  startedAt: number;
  requestsTotal: number;
  errorsTotal: number;
  latencies: LatencyRecord[];
  cache: {
    hits: number;
    misses: number;
  };
  llm: {
    totalCalls: number;
    promptTokens: number;
    completionTokens: number;
    estimatedCostUsd: number;
  };
  recommendations: {
    totalQueries: number;
    totalDurationMs: number;
  };
  search: {
    totalQueries: number;
    totalDurationMs: number;
  };
}

class MetricsRegistry {
  private state: MetricsState = {
    startedAt: Date.now(),
    requestsTotal: 0,
    errorsTotal: 0,
    latencies: [],
    cache: {
      hits: 0,
      misses: 0,
    },
    llm: {
      totalCalls: 0,
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostUsd: 0,
    },
    recommendations: {
      totalQueries: 0,
      totalDurationMs: 0,
    },
    search: {
      totalQueries: 0,
      totalDurationMs: 0,
    },
  };

  /** Record an incoming request completion */
  recordRequest(endpoint: string, durationMs: number, isError = false) {
    this.state.requestsTotal += 1;
    if (isError) this.state.errorsTotal += 1;

    this.state.latencies.push({
      timestamp: Date.now(),
      durationMs,
      endpoint,
    });

    // Retain only last 500 samples to keep memory bound small
    if (this.state.latencies.length > 500) {
      this.state.latencies.shift();
    }
  }

  /** Record cache hit or miss */
  recordCache(hit: boolean) {
    if (hit) {
      this.state.cache.hits += 1;
    } else {
      this.state.cache.misses += 1;
    }
  }

  /** Record LLM invocation */
  recordLlmUsage(promptTokens: number, completionTokens: number, estimatedCostUsd?: number) {
    this.state.llm.totalCalls += 1;
    this.state.llm.promptTokens += promptTokens;
    this.state.llm.completionTokens += completionTokens;
    
    // Default cost estimate: $0.15/1M input, $0.60/1M output (approx GPT-4o-mini rates)
    const cost = estimatedCostUsd ?? (promptTokens * 0.00000015 + completionTokens * 0.0000006);
    this.state.llm.estimatedCostUsd += cost;
  }

  /** Record recommendation pipeline run */
  recordRecommendation(durationMs: number) {
    this.state.recommendations.totalQueries += 1;
    this.state.recommendations.totalDurationMs += durationMs;
  }

  /** Record search query run */
  recordSearch(durationMs: number) {
    this.state.search.totalQueries += 1;
    this.state.search.totalDurationMs += durationMs;
  }

  /** Get snapshot of metrics */
  getSnapshot() {
    const latencies = this.state.latencies.map((l) => l.durationMs).sort((a, b) => a - b);
    const count = latencies.length;

    const p50 = count > 0 ? latencies[Math.floor(count * 0.5)] : 0;
    const p95 = count > 0 ? latencies[Math.floor(count * 0.95)] : 0;
    const avg = count > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / count) : 0;

    const totalCache = this.state.cache.hits + this.state.cache.misses;
    const hitRatio = totalCache > 0 ? Number((this.state.cache.hits / totalCache).toFixed(3)) : 1.0;

    const recCount = this.state.recommendations.totalQueries;
    const avgRecLatency = recCount > 0 ? Math.round(this.state.recommendations.totalDurationMs / recCount) : 0;

    const searchCount = this.state.search.totalQueries;
    const avgSearchLatency = searchCount > 0 ? Math.round(this.state.search.totalDurationMs / searchCount) : 0;

    return {
      uptimeSeconds: Math.floor((Date.now() - this.state.startedAt) / 1000),
      requestsTotal: this.state.requestsTotal,
      errorsTotal: this.state.errorsTotal,
      errorRate: this.state.requestsTotal > 0 ? Number((this.state.errorsTotal / this.state.requestsTotal).toFixed(4)) : 0,
      latency: {
        samples: count,
        p50,
        p95,
        avg,
      },
      cache: {
        hits: this.state.cache.hits,
        misses: this.state.cache.misses,
        hitRatio,
      },
      llm: {
        totalCalls: this.state.llm.totalCalls,
        promptTokens: this.state.llm.promptTokens,
        completionTokens: this.state.llm.completionTokens,
        estimatedCostUsd: Number(this.state.llm.estimatedCostUsd.toFixed(5)),
      },
      recommendations: {
        totalQueries: recCount,
        avgLatencyMs: avgRecLatency,
      },
      search: {
        totalQueries: searchCount,
        avgLatencyMs: avgSearchLatency,
      },
    };
  }

  /** Reset metrics state (useful for tests) */
  reset() {
    this.state = {
      startedAt: Date.now(),
      requestsTotal: 0,
      errorsTotal: 0,
      latencies: [],
      cache: { hits: 0, misses: 0 },
      llm: { totalCalls: 0, promptTokens: 0, completionTokens: 0, estimatedCostUsd: 0 },
      recommendations: { totalQueries: 0, totalDurationMs: 0 },
      search: { totalQueries: 0, totalDurationMs: 0 },
    };
  }
}

export const metrics = new MetricsRegistry();
