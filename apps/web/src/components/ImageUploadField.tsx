'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { uploadImageToCloudinary } from '@/lib/uploads';

interface ImageUploadFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'products' | 'categories' | 'general';
}

export function ImageUploadField({
  id,
  label,
  value,
  onChange,
  folder,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadImageToCloudinary(file, folder);
      onChange(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>

      <div className="flex flex-wrap items-center gap-3">
        <input
          id={id}
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          aria-label={`Upload ${label}`}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <ImagePlus className="mr-1.5 h-4 w-4" />
              {value ? 'Replace Image' : 'Upload Image'}
            </>
          )}
        </Button>

        {value && (
          <div className="inline-flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-1.5 pr-2.5">
            <Image
              src={value}
              alt="Preview"
              width={40}
              height={40}
              className="h-10 w-10 rounded-md object-cover"
            />
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        )}
      </div>

      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
    </div>
  );
}
