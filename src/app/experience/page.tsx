import type { Metadata } from "next";
import Experience from "@/components/experience/Experience";

export const metadata: Metadata = {
  title: "A world by Shaiden",
  description: "Futurist. Builder. Player of the infinite game. Explore a little world of ideas, possibilities, and things I'm bringing to life.",
  robots: { index: false, follow: false },
};

export default function ExperiencePage() {
  return <Experience />;
}
