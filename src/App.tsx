import { type FC } from "react";
import { MotionConfig } from "framer-motion";
import { Analytics } from "@vercel/analytics/react";
import { Hero } from "./components/Hero";
import { Footer } from "./components/Footer";
import { ChoreographyProvider } from "./context/ChoreographyContext";
import { useChoreography } from "./hooks/useChoreography";
import { StagePullback } from "./components/StagePullback";
import { ChoreographyOverlay } from "./components/ChoreographyOverlay";

const AppShell: FC = () => {
  const { status } = useChoreography();

  return (
    <div
      data-choreography-state={status}
      className="h-dvh overflow-hidden bg-[var(--color-surface-dark)] text-white font-sans antialiased"
    >
      <main className="relative z-10 h-full flex flex-col overflow-hidden">
        <StagePullback>
          <Hero />
        </StagePullback>
        <Footer />
      </main>
      <ChoreographyOverlay />
      <Analytics />
    </div>
  );
};

const App: FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <ChoreographyProvider>
        <AppShell />
      </ChoreographyProvider>
    </MotionConfig>
  );
};

export default App;
