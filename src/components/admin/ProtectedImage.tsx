import { useEffect, useState } from 'react';
import { ImageOff, Loader2, Maximize2 } from 'lucide-react';
import { fetchProtectedImageObjectUrl, type QuoteImageRef } from '../../lib/quoteService';

interface ProtectedImageProps {
  image: QuoteImageRef;
  idToken: string | null;
  loadingLabel: string;
  errorLabel: string;
  openFullLabel: string;
  onOpenFull: (objectUrl: string, fileName: string) => void;
}

export function ProtectedImage({
  image,
  idToken,
  loadingLabel,
  errorLabel,
  openFullLabel,
  onOpenFull,
}: ProtectedImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!idToken) {
      setLoading(false);
      setFailed(true);
      return undefined;
    }

    setLoading(true);
    setFailed(false);

    fetchProtectedImageObjectUrl(image.url, idToken)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setObjectUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [image.url, idToken]);

  return (
    <div className="overflow-hidden border border-[#D9D5CC] bg-[#ECE9E2]">
      <div className="relative aspect-[4/3] w-full">
        {loading && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#58554F]">
            <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" aria-hidden="true" />
            <span className="text-[11px]">{loadingLabel}</span>
          </div>
        )}
        {!loading && failed && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-3 text-center text-[#58554F]">
            <ImageOff className="h-5 w-5 text-[#8A8377]" strokeWidth={1.5} aria-hidden="true" />
            <span className="text-[11px]">{errorLabel}</span>
          </div>
        )}
        {!loading && !failed && objectUrl && (
          <>
            <img
              src={objectUrl}
              alt={image.fileName}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onOpenFull(objectUrl, image.fileName)}
              aria-label={`${openFullLabel}: ${image.fileName}`}
              className="absolute end-2 bottom-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#FAF9F6]/60 bg-[#080808]/75 text-[#FAF9F6] transition-colors hover:border-[#9C815D] hover:bg-[#080808]"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      <div className="truncate px-3 py-2 text-[11px] text-[#4F4B44]">{image.fileName}</div>
    </div>
  );
}
