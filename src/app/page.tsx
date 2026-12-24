import { projects } from "@/lib/projects";
import { TL } from "@/lib/path";
import { ProjectLink } from "@/components/ProjectLink";

export default function Home() {
  return (
    <>
      <div className="sr-only">
      <section className="chapter chapter--hero" id="top">
        <div className="card card--hero">
          <p className="kicker">Zerogrove</p>
          <h1 className="display">
            From <em>zero</em>,<br />a grove.
          </h1>
          <p className="lede">
            We build bots, apps and tools we actually want to use. Each one is a branch. Scroll to
            watch the tree grow.
          </p>
          <p className="hint" aria-hidden="true">
            scroll
          </p>
        </div>
      </section>

      {projects.map((p, i) => (
        <section
          key={p.slug}
          id={p.slug}
          className={`chapter ${i % 2 === 0 ? "chapter--left" : "chapter--right"}`}
        >
          <article className="card">
            <p className="kicker">
              <span className="num">0{i + 1}</span> {p.kicker}
            </p>
            <h2 className="title">{p.name}</h2>
            <p className="tagline">{p.tagline}</p>
            <p className="body">{p.description}</p>
            <ul className="tech">
              {p.tech.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <div className="actions">
              <ProjectLink slug={p.slug} className="btn btn--primary">
                Explore {p.name}
              </ProjectLink>
              <a className="btn" href={p.url} target="_blank" rel="noopener noreferrer">
                Visit site
              </a>
            </div>
          </article>
        </section>
      ))}

      <section className="chapter chapter--end" id="about">
        <div className="card card--hero">
          <p className="kicker">The team</p>
          <h2 className="display display--sm">
            Small team, <em>growing grove</em>.
          </h2>
          <p className="lede">
            Zerogrove is a small group of developers making things we wanted to exist. The team is
            growing, and so is the tree.
          </p>
          <div className="actions actions--center">
            <a className="btn btn--primary" href="https://github.com/itszubariel" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>
          <p className="fine">&copy; {new Date().getFullYear()} Zerogrove</p>
        </div>
      </section>
      </div>
      <div aria-hidden="true" style={{ height: `${(TL.screens + 1) * 100}svh` }} />
    </>
  );
}
