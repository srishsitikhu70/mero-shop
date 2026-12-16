import { createHash } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { UploadsService } from './uploads.service.js';

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('UploadsService', () => {
  it('generates a valid Cloudinary SHA-1 signature without multer', () => {
    const service = new UploadsService(
      makeConfig({
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
        CLOUDINARY_API_KEY: '123456',
        CLOUDINARY_API_SECRET: 'super-secret',
      }),
    );

    const res = service.createCloudinarySignature('products');
    expect(res.cloudName).toBe('demo-cloud');
    expect(res.apiKey).toBe('123456');
    expect(res.folder).toBe('mero-shop/products');

    const expectedSig = createHash('sha1')
      .update(`folder=${res.folder}&timestamp=${res.timestamp}super-secret`)
      .digest('hex');
    expect(res.signature).toBe(expectedSig);
  });

  it('sanitizes unknown folder names to general', () => {
    const service = new UploadsService(
      makeConfig({
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
        CLOUDINARY_API_KEY: '123456',
        CLOUDINARY_API_SECRET: 'super-secret',
      }),
    );

    const res = service.createCloudinarySignature('../../etc');
    expect(res.folder).toBe('mero-shop/general');
  });

  it('throws ServiceUnavailableException when Cloudinary env vars are missing', () => {
    const service = new UploadsService(makeConfig({}));
    expect(() => service.createCloudinarySignature('products')).toThrowError(
      ServiceUnavailableException,
    );
  });
});
