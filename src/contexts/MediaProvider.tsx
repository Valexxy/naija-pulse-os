"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { RadioStationItem } from "@/components/GenZMusicSection";
import { TvChannelItem } from "@/components/GenZVideoSection";
import { TopSongItem } from "@/components/GenZMusicSection";

interface MediaContextType {
  mediaData: {
    radioStations: RadioStationItem[];
    tvChannels: TvChannelItem[];
    topSongs: TopSongItem[];
    everyday: { entertainment: Array<{ title: string; url: string }> };
  } | null;
  refetch: () => Promise<void>;
}

const MediaContext = createContext<MediaContextType | undefined>(undefined);

export function MediaProvider({ children }: { children: ReactNode }) {
  const [mediaData, setMediaData] = useState<MediaContextType["mediaData"]>(null);

  const refetch = async () => {
    try {
      const res = await fetch("/api/media");
      if (res.ok) {
        const data = await res.json();
        setMediaData(data);
      }
    } catch {}
  };

  useEffect(() => {
    refetch();
  }, []);

  return (
    <MediaContext.Provider value={{ mediaData, refetch }}>
      {children}
    </MediaContext.Provider>
  );
}

export function useMedia() {
  const ctx = useContext(MediaContext);
  if (!ctx) throw new Error("useMedia must be used within MediaProvider");
  return ctx;
}