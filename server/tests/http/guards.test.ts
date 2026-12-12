import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('Paystack webhook', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'GBGH-ABC234' } });

  it('turns away a request with no signature', async () => {
    const res = await request(app).post('/api/v1/webhooks/paystack').set('content-type', 'application/json').send(body);
    expect(res.status).toBe(401);
  });

  it('turns away a request signed with the wrong key', async () => {
    const forged = createHmac('sha512', 'someone-elses-key').update(body).digest('hex');
    const res = await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('content-type', 'application/json')
      .set('x-paystack-signature', forged)
      .send(body);
    expect(res.status).toBe(401);
  });

  it('turns away a body changed after signing', async () => {
    const signature = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!).update(body).digest('hex');
    const changed = body.replace('GBGH-ABC234', 'GBGH-XYZ789');
    const res = await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('content-type', 'application/json')
      .set('x-paystack-signature', signature)
      .send(changed);
    expect(res.status).toBe(401);
  });
});

describe('scheduled jobs route', () => {
  it('turns away a request with no secret', async () => {
    const res = await request(app).post('/internal/jobs/run');
    expect(res.status).toBe(401);
  });

  it('turns away a wrong secret, whatever its length', async () => {
    for (const secret of ['nope', 'test-job-secreX', 'test-job-secret-but-longer']) {
      const res = await request(app).post('/internal/jobs/run').set('x-job-secret', secret);
      expect(res.status).toBe(401);
    }
  });
});
