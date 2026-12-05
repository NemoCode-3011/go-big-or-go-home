import { pool } from './database/db';
import { runJobs } from './services/jobs.service';

runJobs()
  .then((result) => console.log('Jobs finished:', JSON.stringify(result, null, 2)))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());