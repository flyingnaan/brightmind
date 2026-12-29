import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Layout from "./components/Layout";
import Games from "./pages/Games";
import HowItWorks from "./pages/HowItWorks";
import Progress from "./pages/Progress";
import PlayGame from "./pages/PlayGame";
import CoachTest from "./pages/CoachTest";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Index />} />
            <Route path="/games" element={<Games />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/play/:gameId" element={<PlayGame />} />
            <Route path="/coach-test" element={<CoachTest />} />
          </Route>
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
