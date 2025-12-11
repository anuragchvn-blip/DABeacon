/**
 * Structured JSON Logger for DABeacon
 * Provides consistent logging with request IDs and correlation
 */

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

interface LogContext {
  requestId?: string;
  l2_id?: string;
  submissionId?: string;
  [key: string]: any;
}

class Logger {
  private context: LogContext;

  constructor(context: LogContext = {}) {
    this.context = context;
  }

  /**
   * Create child logger with additional context
   */
  child(additionalContext: LogContext): Logger {
    return new Logger({ ...this.context, ...additionalContext });
  }

  private log(level: LogLevel, msg: string, meta: Record<string, any> = {}): void {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      msg,
      ...this.context,
      ...meta,
    };

    const output = JSON.stringify(logEntry);

    switch (level) {
      case LogLevel.ERROR:
        console.error(output);
        break;
      case LogLevel.WARN:
        console.warn(output);
        break;
      case LogLevel.DEBUG:
        if (process.env.LOG_LEVEL === 'debug') {
          console.log(output);
        }
        break;
      default:
        console.log(output);
    }
  }

  debug(msg: string, meta?: Record<string, any>): void {
    this.log(LogLevel.DEBUG, msg, meta);
  }

  info(msg: string, meta?: Record<string, any>): void {
    this.log(LogLevel.INFO, msg, meta);
  }

  warn(msg: string, meta?: Record<string, any>): void {
    this.log(LogLevel.WARN, msg, meta);
  }

  error(msg: string, error?: Error | any, meta?: Record<string, any>): void {
    const errorMeta = error
      ? {
          error: {
            message: error.message,
            stack: error.stack,
            ...error,
          },
        }
      : {};
    this.log(LogLevel.ERROR, msg, { ...errorMeta, ...meta });
  }
}

// Global logger instance
export const logger = new Logger();

/**
 * Generate unique request ID
 */
export function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Express middleware for request logging
 */
export function requestLoggingMiddleware(req: any, res: any, next: any): void {
  const requestId = generateRequestId();
  req.requestId = requestId;
  
  const requestLogger = logger.child({ requestId });
  req.logger = requestLogger;

  const startTime = Date.now();

  requestLogger.info('Incoming request', {
    method: req.method,
    path: req.path,
    query: req.query,
  });

  // Log response
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    requestLogger.info('Request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: duration,
    });
  });

  next();
}
