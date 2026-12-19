
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { initialiserTheme } from "@/lib/theme";
import { enregistrerServiceWorker } from "@/lib/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

initialiserTheme();
enregistrerServiceWorker();

// Cache partagé entre toutes les pages : on réaffiche tout de suite ce qu'on a déjà,
// puis on rafraîchit en arrière-plan.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
