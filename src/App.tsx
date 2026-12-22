import { FC } from "react";
import { Analytics } from "@vercel/analytics/react";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Footer } from "./components/Footer";

const App: FC = () => {
  return (
    <div className="h-screen overflow-hidden bg-[var(--color-surface-dark)] text-white font-sans antialiased">
      <main className="relative z-10 h-full flex flex-col overflow-hidden">
        <Header />
        <div className="relative flex flex-1 min-h-0 flex-col scale-90 origin-center">
          <Hero />
        </div>
        <Footer />
      </main>
      <Analytics />
    </div>
  );
};

export default App;
