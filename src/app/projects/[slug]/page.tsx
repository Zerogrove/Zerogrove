import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject, projects } from "@/lib/projects";
import { BackLink, ProjectLink } from "@/components/ProjectLink";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  return {
    title: `${p.name}: ${p.tagline}`,
    description: p.description,
    alternates: { canonical: `/projects/${p.slug}` },
    openGraph: { title: `${p.name} by Zerogrove`, description: p.description, url: `/projects/${p.slug}` },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const i = projects.findIndex((x) => x.slug === slug);
  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];

  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: p.name,
    description: p.description,
    url: p.url,
    applicationCategory: p.kicker,
    author: { "@type": "Organization", name: "Zerogrove", url: "https://zerogrove.com" },
  };

  return (
    <section className="sr-only">
      <article className="panel">
        <BackLink className="back">← Back to the tree</BackLink>
        <p className="kicker">{p.kicker}</p>
        <h1 className="title title--xl">{p.name}</h1>
        <p className="tagline">{p.tagline}</p>
        <p className="body">{p.description}</p>

        <ul className="tech">
          {p.tech.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <div className="actions">
          <a className="btn btn--primary" href={p.url} target="_blank" rel="noopener noreferrer">
            Visit {p.name}
          </a>
          {p.github && (
            <a className="btn" href={p.github} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          )}
        </div>

        {p.parts && p.parts.length > 0 && (
          <div className="parts">
            <h2 className="parts-title">Part of this project</h2>
            <ul>
              {p.parts.map((part) => (
                <li key={part.name}>
                  <a href={part.url} target="_blank" rel="noopener noreferrer">
                    <strong>{part.name}</strong>
                    <span>{part.note}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <nav className="pager" aria-label="More projects">
          <ProjectLink slug={prev.slug} className="pager-link">
            <small>Previous</small>
            {prev.name}
          </ProjectLink>
          <ProjectLink slug={next.slug} className="pager-link pager-link--next">
            <small>Next</small>
            {next.name}
          </ProjectLink>
        </nav>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </section>
  );
}
