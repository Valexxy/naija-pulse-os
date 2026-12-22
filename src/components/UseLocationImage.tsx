"use client";

import { useEffect, useState } from "react";
import { Image, Loader2 } from "lucide-react";

interface ImageResult {
  image: string;
  alt: string;
  width: number;
  height: number;
  source: "unsplash" | "wikimedia" | "fallback";
}

interface UseLocationImageProps {
  category: "history" | "geography" | "culture" | "achievement" | "wisdom";
  location?: string;
  onImageLoad?: (img: HTMLImageElement) => void;
  onError?: (error: Error) => void;
}

export function UseLocationImage({
  category,
  location,
  onImageLoad,
  onError,
}: UseLocationImageProps) {
  const [imageResult, setImageResult] = useState<ImageResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgRef, setImgRef] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    fetchImage();
  }, [category, location]);

  const fetchImage = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/images?category=${category}&location=${location || ""}`
      );
      if (!res.ok) throw new Error("Failed to fetch image");
      const data = await res.json();
      setImageResult(data);
    } catch (error) {
      console.error("Failed to fetch image:", error);
      setImageResult({
        image: "/icon.svg",
        alt: "Naija Pulse OS",
        width: 800,
        height: 450,
        source: "fallback",
      });
    } finally {
      setLoading(false);
    }
  };

  // Image load handler
  useEffect(() => {
    if (!imgRef) return;
    
    const handleLoad = () => {
      setLoading(false);
      onImageLoad?.(imgRef);
    };

    const handleError = (e: Event) => {
      onError?.(new Error(`Image load failed: ${e.type}`));
      // Try fallback
      fetchImage();
    };

    imgRef.addEventListener("load", handleLoad);
    imgRef.addEventListener("error", handleError);

    return () => {
      imgRef.removeEventListener("load", handleLoad);
      imgRef.removeEventListener("error", handleError);
    };
  }, [imgRef, onImageLoad, onError]);

  if (loading && imageResult === null) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="h-6 w-6 mx-auto mb-2" />
        <p className="text-[10px] text-slate-500">Loading image...</p>
      </div>
    );
  }

  return (
    <div className="image-container rounded-xl overflow-hidden border-2 border-slate-800/50">
      {imageResult && (
        <img
          ref={setImgRef}
          src={imageResult.image}
          alt={imageResult.alt}
          width={imageResult.width}
          height={imageResult.height}
          loading="lazy"
          className="w-full h-auto object-cover transition-opacity duration-500"
          style={{ opacity: imageResult.source === "fallback" ? 0.8 : 1 }}
        />
      )}

      {/* Source badge */}
      {imageResult && (
        <div className="p-2 text-[7px] text-slate-400 bg-slate-950/80">
          {imageResult.source}
        </div>
      )}

      {/* Loading placeholder */}
      {!imageResult && (
        <div className="h-48 bg-slate-800/50 flex items-center justify-center text-slate-400">
          <Loader2 className="h-4 w-4" /> Loading
        </div>
      )}
    </div>
  );
}