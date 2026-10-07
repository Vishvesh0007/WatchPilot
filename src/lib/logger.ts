type LogLevel = "debug" | "info" | "warn" | "error";

interface LogPayload {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class StructuredLogger {
  private format(level: LogLevel, message: string, context?: Record<string, unknown>, error?: unknown): string {
    const payload: LogPayload = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(context ? { context } : {}),
      ...(error instanceof Error
        ? {
            error: {
              name: error.name,
              message: error.message,
              stack: error.stack,
            },
          }
        : {}),
    };
    return JSON.stringify(payload);
  }

  debug(message: string, context?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === "development") {
      console.debug(this.format("debug", message, context));
    }
  }

  info(message: string, context?: Record<string, unknown>): void {
    console.info(this.format("info", message, context));
  }

  warn(message: string, context?: Record<string, unknown>, error?: unknown): void {
    console.warn(this.format("warn", message, context, error));
  }

  error(message: string, context?: Record<string, unknown>, error?: unknown): void {
    console.error(this.format("error", message, context, error));
  }
}

export const logger = new StructuredLogger();
