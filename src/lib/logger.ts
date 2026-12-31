import pino from "pino";

/**
 * Production-grade structured JSON logger with automatic secret redaction.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
  redact: {
    paths: [
      "*.apiKey",
      "*.token",
      "*.password",
      "*.privateKey",
      "*.secret",
      "headers.authorization",
      "headers.cookie",
    ],
    censor: "[REDACTED]",
  },
});
