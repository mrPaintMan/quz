"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";
import { ServerClockSync } from "@/features/shared/time/ServerClockSync";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexProvider client={convex}>
      {/* Every page counts down on the server's time, whatever this device's clock says (D76). */}
      <ServerClockSync />
      {children}
    </ConvexProvider>
  );
}
