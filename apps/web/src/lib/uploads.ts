import { api } from '@/lib/api';

export interface CloudinarySignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export async function uploadImageToCloudinary(
  file: File,
  folder: 'products' | 'categories' | 'general' = 'general',
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be 5MB or smaller.');
  }

  const { data: sig } = await api.post<CloudinarySignature>(
    '/uploads/cloudinary-signature',
    { folder },
  );

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sig.apiKey);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('signature', sig.signature);
  formData.append('folder', sig.folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  if (!response.ok) {
    const errBody = (await response.json().catch(() => null)) as
      | { error?: { message?: string } }
      | null;
    throw new Error(errBody?.error?.message || 'Cloudinary upload failed');
  }

  const uploaded = (await response.json()) as { secure_url?: string };
  if (!uploaded.secure_url) {
    throw new Error('Cloudinary did not return an image URL');
  }

  return uploaded.secure_url;
}
