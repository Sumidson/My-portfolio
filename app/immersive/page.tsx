import Journey from "../components/Journey";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import About from "../components/About";
import Services from "../components/Services";
import Skills from "../components/Skills";
import Experience from "../components/Experience";
import Projects from "../components/Projects";
import Contact from "../components/Contact";
import Footer from "../components/Footer";

/**
 * One continuous journey. The sections below are "stations" the 3D camera
 * visits as you scroll (see components/Journey.tsx + lib/scene/*).
 *
 *   01 Introduction → 02 About (+ Services) → 03 Technical Arsenal
 *   → 04 Experience → 05 Featured Projects → 06 Contact
 */
export default function Home() {
  return (
    <Journey>
      <Navbar />
      <main>
        <Hero />
        <About />
        <Services />
        <Skills />
        <Experience />
        <Projects />
        <Contact />
      </main>
      <Footer />
    </Journey>
  );
}
