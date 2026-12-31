import { expect, it, vi } from 'vitest';
import { validEndpoint } from './worklogApi';

it('accepts only deployed Apps Script endpoints without credentials or query parameters', () => {
  const url = 'https://script.google.com/macros/s/TEST_ID/exec';
  expect(validEndpoint(url)).toBe(true);
  for (const other of ['', url + '?key=x', url.replace('exec', 'dev'), url.replace('.com', '.com.example')]) {
    expect(validEndpoint(other)).toBe(false);
  }
});

it('reuses the request and device IDs after a lost response and keeps the key out of URLs', async () => {
  const url = 'https://script.google.com/macros/s/TEST_ID/exec';
  vi.stubEnv('VITE_GAS_ENDPOINT_URL', url);
  vi.stubEnv('VITE_DEMO', 'false');
  vi.resetModules();
  const requests: Array<{clientRequestId: string; device: string}> = [];
  const fetchMock = vi.fn(async (endpoint: string, options: RequestInit) => {
    expect(endpoint).toBe(url);
    expect(options.method).toBe('POST');
    const body = JSON.parse(String(options.body));
    requests.push(body);
    if (requests.length === 1) throw Error('lost response');
    return Response.json({ok:true, requestId:'WL-' + body.clientRequestId, addedRecords:[{}]});
  });
  vi.stubGlobal('fetch', fetchMock);
  try {
    const { submitWorklog } = await import('./worklogApi');
    const send = () => submitWorklog({ endpointUrl:url, accessKey:'test' }, {
      memberId:'a', memberName:'A', workDate:'2026-12-31', dailyNote:'', entries:[],
    });
    await expect(send()).rejects.toThrow();
    await send();
    await send();
    expect(requests[0].clientRequestId).toBe(requests[1].clientRequestId);
    expect(requests[0].device).toBe(requests[1].device);
    expect(requests[2].clientRequestId).not.toBe(requests[1].clientRequestId);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

it('flags retries that resolve to an already cancelled record and rotates next request ID', async () => {
  const url = 'https://script.google.com/macros/s/TEST_ID/exec';
  vi.stubEnv('VITE_GAS_ENDPOINT_URL', url);
  vi.stubEnv('VITE_DEMO', 'false');
  vi.resetModules();
  const requests: Array<{ clientRequestId: string }> = [];
  const fetchMock = vi.fn(async (_endpoint: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    requests.push(body);
    return Response.json({
      ok: true,
      requestId: 'WL-' + body.clientRequestId,
      addedRecords: [{ status: requests.length === 1 ? 'cancelled' : 'active' }],
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  try {
    const { submitWorklog } = await import('./worklogApi');
    const payload = { memberId: 'a', memberName: 'A', workDate: '2026-12-31', dailyNote: '', entries: [] };
    const first = await submitWorklog({ endpointUrl: url, accessKey: 'test' }, payload);
    expect(first.alreadyCancelled).toBe(true);
    const second = await submitWorklog({ endpointUrl: url, accessKey: 'test' }, payload);
    expect(second.alreadyCancelled).toBe(false);
    expect(second.requestId).not.toBe(first.requestId);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
