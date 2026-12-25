import { brief, projects } from "@/lib/projects";
import { STATIONS } from "@/lib/story";
import { team } from "@/lib/team";
import { ProjectLink } from "@/components/ProjectLink";

export default function Home() {
  return (
    <>
      <section className="beat beat--low" data-beat="hero">
        <h1 className="display">
          From zero, <em>a grove.</em>
        </h1>
        <p className="lede">Zerogrove makes bots, apps and tools built to be used. Follow the light through the tree.</p>
        <span className="cue" aria-hidden="true" />
      </section>

      <section className="beat beat--side" data-beat="heart">
        <h2 className="title">Everything grows from here.</h2>
        <p className="lede">This is the heart of the tree. Every branch runs back to it.</p>
      </section>

      {projects.map((p) => (
        <section key={p.slug} className="beat beat--side" data-beat={p.slug}>
          <p className="kicker" style={{ color: p.accent }}>
            {p.kicker}
          </p>
          <h2 className={p.name.length > 9 ? "display display--sm" : "display"}>{p.name}</h2>
          <p className="lede">{brief(p)}</p>
          <div className="actions">
            <ProjectLink slug={p.slug} className="btn btn--primary">
              Go inside
            </ProjectLink>
          </div>
        </section>
      ))}

      <section className="beat beat--low" data-beat="end">
        <h2 className="display display--sm">
          Many branches, <em>one grove.</em>
        </h2>
        <p className="lede">Zerogrove is an independent company. Every project is its own branch, and there is always room for another.</p>
        <ul className="team" aria-label="The team">
          {team.map((m) => (
            <li key={m.name}>
              <a href={m.url} target="_blank" rel="noopener noreferrer">
                <strong>{m.name}</strong> {m.role}
              </a>
            </li>
          ))}
        </ul>
        <div className="actions">
          <a className="btn btn--primary" href="https://github.com/Zerogrove" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
        <p className="fine">
          Inspired by Yggdrasil, the Norse world tree, and the ending of Loki season 2.
          <br />
          &copy; {new Date().getFullYear()} Zerogrove
        </p>
      </section>

      <div aria-hidden="true" style={{ height: `${STATIONS.length * 100}svh` }} />
    </>
  );
}
