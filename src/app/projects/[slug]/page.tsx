import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject, projects } from "@/lib/projects";
import { embed, LOGO } from "@/lib/site";
import { BackLink } from "@/components/ProjectLink";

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
    ...embed(`${p.name} by Zerogrove`, p.description, `/projects/${p.slug}`),
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();

  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: p.name,
    description: p.description,
    url: p.url,
    applicationCategory: p.kicker,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Organization", name: "Zerogrove", url: "https://zerogrove.com", logo: LOGO.url },
  };

  return (
    <article data-world style={{ "--accent": p.accent } as React.CSSProperties}>
      <BackLink className="back">← Back to the tree</BackLink>
      <section className="room">
        <h1 className="sr-only">{p.name}</h1>
        <p className="title">{p.tagline}</p>
        <ul className="links">
          <li>
            <a className="btn btn--primary" href={p.url} target="_blank" rel="noopener noreferrer">
              Visit {p.name}
            </a>
          </li>
          {p.parts?.map((part) => (
            <li key={part.name}>
              <a href={part.url} target="_blank" rel="noopener noreferrer">
                {part.name}
              </a>
            </li>
          ))}
          {p.github && (
            <li>
              <a href={p.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
          )}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </article>
  );
}
