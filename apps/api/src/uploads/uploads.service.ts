import { createHash } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CloudinarySignatureResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
}

const ALLOWED_FOLDERS = new Set(['products', 'categories', 'general']);

@Injectable()
export class UploadsService {
  constructor(private readonly configService: ConfigService) {}

  createCloudinarySignature(folderInput?: string): CloudinarySignatureResponse {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET')?.trim();

    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException('Cloudinary is not configured on the server');
    }

    const sanitizedSubfolder =
      folderInput && ALLOWED_FOLDERS.has(folderInput) ? folderInput : 'general';
    const baseFolder =
      this.configService.get<string>('CLOUDINARY_UPLOAD_FOLDER')?.trim() || 'mero-shop';
    const folder = `${baseFolder}/${sanitizedSubfolder}`;
    const timestamp = Math.floor(Date.now() / 1000);

    // Cloudinary requires parameters sorted alphabetically, joined with '&', followed by apiSecret
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash('sha1')
      .update(`${paramsToSign}${apiSecret}`)
      .digest('hex');

    return {
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature,
    };
  }
}
