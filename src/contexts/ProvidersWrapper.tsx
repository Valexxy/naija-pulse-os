"use client";

import { ReactNode } from "react";
import { AuthProvider } from "./AuthProvider";
import { GeoProvider } from "./GeoProvider";
import { SwarmProvider } from "./SwarmProvider";
import { MediaProvider } from "./MediaProvider";
import { NotificationProvider } from "./NotificationProvider";
import { UIProvider } from "./UIProvider";
import { UnifiedSystemProvider } from "./UnifiedSystemProvider";
import { PulseSnapshot } from "@/lib/types";

interface ProvidersWrapperProps {
  children: ReactNode;
  initialSnapshot?: PulseSnapshot;
}

export function ProvidersWrapper({ children, initialSnapshot }: ProvidersWrapperProps) {
  return (
    <AuthProvider>
      <GeoProvider>
        <SwarmProvider initialSnapshot={initialSnapshot}>
          <MediaProvider>
            <NotificationProvider>
              <UIProvider>
                <UnifiedSystemProvider userCoordinate={{ lat: 6.5244, lng: 3.3792 }}>
                  {children}
                </UnifiedSystemProvider>
              </UIProvider>
            </NotificationProvider>
          </MediaProvider>
        </SwarmProvider>
      </GeoProvider>
    </AuthProvider>
  );
}