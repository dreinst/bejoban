"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";

// Data master jarang berubah dan perubahan datang lewat event realtime, jadi tidak perlu diambil ulang tiap fokus.
const DATA_SEGAR_MS = 30_000;

function buatQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: DATA_SEGAR_MS, refetchOnWindowFocus: false, retry: 1 } },
  });
}

/** Penyedia untuk komponen klien di kerangka aplikasi: React Query dan toast. */
export function PenyediaKlien({ children }: { children: ReactNode }) {
  const [queryClient] = useState(buatQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster>{children}</Toaster>
    </QueryClientProvider>
  );
}
