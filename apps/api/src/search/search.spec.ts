import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchService } from './search.service.js';

function makeConfig(url?: string): ConfigService {
  return {
    get: (key: string) => (key === 'ELASTICSEARCH_URL' ? url : undefined),
  } as unknown as ConfigService;
}

describe('SearchService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns null when ELASTICSEARCH_URL is not configured', async () => {
    const service = new SearchService(makeConfig(undefined), {} as never);
    const result = await service.searchProducts({
      search: 'headphones',
      page: 1,
      limit: 8,
    });
    expect(result).toBeNull();
  });

  it('queries Elasticsearch with multi_match fuzziness and returns ordered ids', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        hits: {
          total: { value: 2 },
          hits: [{ _id: '12' }, { _id: '5' }],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new SearchService(makeConfig('http://localhost:9200'), {} as never);
    const result = await service.searchProducts({
      search: 'headphons',
      category: 'electronics',
      page: 1,
      limit: 8,
    });

    expect(result).toEqual({ ids: [12, 5], total: 2 });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:9200/products/_search',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('falls back to null when Elasticsearch request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    const service = new SearchService(makeConfig('http://localhost:9200'), {} as never);
    const result = await service.searchProducts({
      search: 'keyboard',
      page: 1,
      limit: 8,
    });
    expect(result).toBeNull();
  });
});
