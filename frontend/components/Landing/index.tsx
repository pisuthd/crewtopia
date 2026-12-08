'use client';

import Navbar from './Navbar';
import Hero from './Hero';
import LivePreview from './LivePreview';
import Features from './Features';
import Teams from './Teams';
import Benefits from './Benefits';
import AgentReadme from './AgentReadme';
import Pricing from './Pricing';
import Faq from './Faq';
import Footer from './Footer';

export default function Landing() {
  return (
    <main className="bg-white text-navy">
      <Navbar />
      <Hero />
      {/* <LivePreview /> — hidden for mainnet launch */}
      <Features />
      <Teams />
      <Benefits />
      {/* <HowItWorks /> — chat-teaser hidden for now */}
      {/* <Pricing /> — hire CTA hidden for now */}
      <AgentReadme />
      <Faq />
      <Footer />
    </main>
  );
}
