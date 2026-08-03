import { beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 Chrome/136.0.0.0',
    appVersion: '5.0 Chrome/136.0.0.0',
    appCodeName: 'Mozilla'
  });
});

describe('Dycast request configuration', () => {
  it('builds proxy and direct URLs without duplicate slashes', async () => {
    const {
      buildDyCastRequestUrl,
      DEFAULT_DYCAST_REQUEST_OPTIONS,
      DIRECT_DOUYIN_REQUEST_OPTIONS
    } = await import('@/core/request');

    expect(buildDyCastRequestUrl(DEFAULT_DYCAST_REQUEST_OPTIONS.baseUrl, '/12345678')).toBe(
      '/dylive/12345678'
    );
    expect(buildDyCastRequestUrl(DIRECT_DOUYIN_REQUEST_OPTIONS.baseUrl, '/webcast/im/fetch/')).toBe(
      'https://live.douyin.com/webcast/im/fetch/'
    );
    expect(DIRECT_DOUYIN_REQUEST_OPTIONS).toMatchObject({
      credentials: 'include',
      useManualCookieProxy: false
    });
  });
});
