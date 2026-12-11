import { startCoveyFromEnvironment } from './server.js';
import path from 'node:path';
import { ensureUpdateToken } from './update-auth.js';

export async function runCoveyServer(env = process.env) {
  if (process.argv.includes('--show-update-key')) {
    const dataDirectory = path.resolve(env.COVEY_DATA_DIR || path.join(env.COVEY_RUNTIME_ROOT || process.cwd(), 'data'));
    process.stdout.write(`${ensureUpdateToken(dataDirectory, env.COVEY_UPDATE_TOKEN || '')}\n`);
    return null;
  }
  const runtime = await startCoveyFromEnvironment(env);
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await runtime.stop();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  return runtime;
}
