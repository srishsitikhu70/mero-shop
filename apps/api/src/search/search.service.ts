import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';

export interface SearchableProduct {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: unknown;
  isActive: boolean;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  createdAt: Date;
  category?: {
    name: string;
    slug: string;
  } | null;
}

export interface EsSearchResult {
  ids: number[];
  total: number;
}

const PRODUCTS_INDEX = 'products';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private initPromise: Promise<boolean> | null = null;
  private indexed = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private get baseUrl(): string | null {
    const url = this.configService.get<string>('ELASTICSEARCH_URL')?.trim();
    return url ? url.replace(/\/+$/, '') : null;
  }

  async onModuleInit(): Promise<void> {
    if (!this.baseUrl) return;
    void this.ensureInitialized();
  }

  private async ensureInitialized(): Promise<boolean> {
    if (!this.baseUrl) return false;
    if (this.indexed) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const ok = await this.ensureIndex();
        if (!ok) return false;
        const countRes = await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}/_count`);
        if (!countRes.ok) {
          return false;
        }
        const body = (await countRes.json()) as { count?: number };
        if ((body.count ?? 0) === 0) {
          await this.reindexAll();
        }
        this.indexed = true;
        return true;
      } catch (err) {
        this.logger.warn(
          `Elasticsearch initialization deferred: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  async ensureIndex(): Promise<boolean> {
    if (!this.baseUrl) return false;
    const head = await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}`, { method: 'HEAD' });
    if (head.ok) return true;

    const create = await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mappings: {
          properties: {
            id: { type: 'integer' },
            name: { type: 'text' },
            slug: { type: 'keyword' },
            description: { type: 'text' },
            categoryName: { type: 'text' },
            categorySlug: { type: 'keyword' },
            basePrice: { type: 'float' },
            isActive: { type: 'boolean' },
            isFeatured: { type: 'boolean' },
            isFlashSale: { type: 'boolean' },
            createdAt: { type: 'date' },
          },
        },
      }),
    });
    return create.ok;
  }

  async indexProduct(product: SearchableProduct): Promise<void> {
    if (!this.baseUrl) return;
    try {
      await this.ensureIndex();
      const res = await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}/_doc/${product.id}?refresh=wait_for`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description,
          categoryName: product.category?.name ?? '',
          categorySlug: product.category?.slug ?? '',
          basePrice: Number(product.basePrice),
          isActive: product.isActive,
          isFeatured: Boolean(product.isFeatured),
          isFlashSale: Boolean(product.isFlashSale),
          createdAt: product.createdAt,
        }),
      });
      if (!res.ok) {
        this.logger.warn(`Failed to index product ${product.id}: status ${res.status}`);
      }
    } catch (err) {
      this.logger.warn(
        `Failed to index product ${product.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async deleteProduct(productId: number): Promise<void> {
    if (!this.baseUrl) return;
    try {
      const res = await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}/_doc/${productId}?refresh=wait_for`, {
        method: 'DELETE',
      });
      if (!res.ok && res.status !== 404) {
        this.logger.warn(`Failed to remove product ${productId} from index: status ${res.status}`);
      }
    } catch (err) {
      this.logger.warn(
        `Failed to remove product ${productId} from index: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async reindexAll(): Promise<{ indexed: number }> {
    if (!this.baseUrl) {
      return { indexed: 0 };
    }
    await this.ensureIndex();
    const products = await this.prisma.product.findMany({
      include: { category: true },
    });

    const activeIds = new Set(products.map((p) => String(p.id)));

    const lines: string[] = [];
    for (const p of products) {
      lines.push(JSON.stringify({ index: { _index: PRODUCTS_INDEX, _id: String(p.id) } }));
      lines.push(
        JSON.stringify({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          categoryName: p.category?.name ?? '',
          categorySlug: p.category?.slug ?? '',
          basePrice: Number(p.basePrice),
          isActive: p.isActive,
          isFeatured: Boolean(p.isFeatured),
          isFlashSale: Boolean(p.isFlashSale),
          createdAt: p.createdAt,
        }),
      );
    }

    if (lines.length > 0) {
      const res = await fetch(`${this.baseUrl}/_bulk?refresh=wait_for`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-ndjson' },
        body: `${lines.join('\n')}\n`,
      });

      if (!res.ok) {
        throw new Error(`Elasticsearch bulk index failed with status ${res.status}`);
      }
    }

    try {
      const deleteQuery =
        activeIds.size === 0
          ? { query: { match_all: {} } }
          : { query: { bool: { must_not: [{ ids: { values: Array.from(activeIds) } }] } } };
      await fetch(`${this.baseUrl}/${PRODUCTS_INDEX}/_delete_by_query?refresh=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deleteQuery),
      });
    } catch (err) {
      this.logger.warn(
        `Failed to prune orphaned Elasticsearch docs: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }

    return { indexed: products.length };
  }

  async searchProducts(params: {
    search: string;
    category?: string;
    sort?: 'newest' | 'price_asc' | 'price_desc';
    featured?: boolean;
    flashSale?: boolean;
    minPrice?: number;
    maxPrice?: number;
    page: number;
    limit: number;
  }): Promise<EsSearchResult | null> {
    if (!this.baseUrl) return null;

    const term = params.search.trim();
    if (!term) return null;

    const filter: Array<Record<string, unknown>> = [{ term: { isActive: true } }];
    if (params.featured) {
      filter.push({ term: { isFeatured: true } });
    }
    if (params.flashSale) {
      filter.push({ term: { isFlashSale: true } });
    }
    if (params.category && params.category.trim().length > 0) {
      filter.push({ term: { categorySlug: params.category.trim() } });
    }
    if (params.minPrice !== undefined || params.maxPrice !== undefined) {
      filter.push({
        range: {
          basePrice: {
            ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
            ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
          },
        },
      });
    }

    let sort: Array<Record<string, unknown>> = [{ _score: 'desc' }, { createdAt: 'desc' }];
    if (params.sort === 'price_asc') {
      sort = [{ basePrice: 'asc' }];
    } else if (params.sort === 'price_desc') {
      sort = [{ basePrice: 'desc' }];
    }

    const from = (params.page - 1) * params.limit;

    const escapedWildcard = term
      .toLowerCase()
      .replace(/([*?\\])/g, '\\$1');
    const isSingleWord = !/\s/.test(term);

    const shouldClauses: Array<Record<string, unknown>> = [
      {
        multi_match: {
          query: term,
          fields: ['name^3', 'categoryName^2', 'description'],
          fuzziness: 'AUTO',
          prefix_length: 1,
          ...(isSingleWord ? {} : { operator: 'and' }),
        },
      },
    ];

    if (isSingleWord) {
      shouldClauses.push(
        {
          wildcard: {
            name: {
              value: `*${escapedWildcard}*`,
              case_insensitive: true,
              boost: 2,
            },
          },
        },
        {
          wildcard: {
            description: {
              value: `*${escapedWildcard}*`,
              case_insensitive: true,
            },
          },
        },
      );
    }

    const payload = JSON.stringify({
      from,
      size: params.limit,
      query: {
        bool: {
          must: [
            {
              bool: {
                should: shouldClauses,
                minimum_should_match: 1,
              },
            },
          ],
          filter,
        },
      },
      sort,
      _source: false,
    });

    const executeSearch = () =>
      fetch(`${this.baseUrl}/${PRODUCTS_INDEX}/_search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });

    try {
      let res = await executeSearch();

      if (res.status === 404) {
        const ready = await this.ensureInitialized();
        if (ready) {
          res = await executeSearch();
        }
      }

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as {
        hits?: {
          total?: { value?: number };
          hits?: Array<{ _id?: string }>;
        };
      };

      const total = data.hits?.total?.value ?? 0;
      const ids = (data.hits?.hits ?? [])
        .map((h) => Number(h._id))
        .filter((id) => Number.isInteger(id) && id > 0);

      return { ids, total };
    } catch {
      return null;
    }
  }
}
