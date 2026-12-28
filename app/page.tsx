import "./site/site.css";
import Background from "./site/Background";
import Nav from "./site/Nav";
import SideTicks from "./site/SideTicks";
import Hero from "./site/Hero";
import Circles from "./site/Circles";
import Statement from "./site/Statement";
import Demos from "./site/Demos";
import Works from "./site/Works";
import Journey from "./site/Journey";
import Stack from "./site/Stack";
import About from "./site/About";
import Contact from "./site/Contact";
import Hands from "./site/Hands";
import { profile } from "./data/portfolio";

/**
 * Home. Layout and interactions are inspired by poulo.site (floating pill nav,
 * portrait hero, live mini-demos, filterable project showcase). The earlier 3D
 * city lives on at /immersive.
 */
export default function Home() {
  return (
    <div className="pf">
      <Background />
      <Nav />
      <SideTicks />
      <main>
        <Hero />
        <Circles />
        <section className="pf-section pf-section--tight" aria-label="Summary">
          <Statement />
        </section>
        <Demos />
        <Works />
        <Journey />
        <Stack />
        <About />
        <Contact />
        <Hands />
      </main>
      <footer className="pf-foot">
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <a href="#home">Back to top ↑</a>
      </footer>
    </div>
  );
}
