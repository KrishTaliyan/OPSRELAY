import { env } from '../config/env.js';

function write(level, message, context) {
  if (env.NODE_ENV === 'test') return;
  const stream = level === 'error' ? process.stderr : process.stdout;
  const time = new Date().toISOString();
  // JSON lines in production so a log platform can index them; plain text while developing.
  const line = env.isProduction
    ? JSON.stringify({ time, level, message, ...context })
    : `${time} ${level.toUpperCase()} ${message}${context ? ` ${JSON.stringify(context)}` : ''}`;
  stream.write(`${line}\n`);
}

export const logger = {
  info: (message, context) => write('info', message, context),
  warn: (message, context) => write('warn', message, context),
  error: (message, context) => write('error', message, context),
};
