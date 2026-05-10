import { createContext, useContext } from 'react';
import type { Logger } from '@/logging/logger';

export const LoggerContext = createContext<Logger | null>(null);

export function useLogger(): Logger {
  const logger = useContext(LoggerContext);
  if (!logger) {
    throw new Error('LoggerContext not provided');
  }
  return logger;
}
