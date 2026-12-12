const isDev = process.env.NODE_ENV !== 'production';

export const logger = {
  info: (msg: string, meta?: object) => {
    if (isDev) console.log(`[INFO] ${new Date().toISOString()} - ${msg}`, meta ? JSON.stringify(meta) : '');
    else console.log(JSON.stringify({ level: 'info', msg, ...meta, timestamp: new Date().toISOString() }));
  },
  warn: (msg: string, meta?: object) => {
    if (isDev) console.warn(`[WARN] ${new Date().toISOString()} - ${msg}`, meta ? JSON.stringify(meta) : '');
    else console.warn(JSON.stringify({ level: 'warn', msg, ...meta, timestamp: new Date().toISOString() }));
  },
  error: (msg: string, error?: any) => {
    if (isDev) console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`, error || '');
    else console.error(JSON.stringify({ level: 'error', msg, error: error?.message || error, timestamp: new Date().toISOString() }));
  },
};
