import Reveal from "./Reveal.jsx";
import { PROJECTS, localizeProject } from "../data/projects.js";
import { useLanguage } from "../context/LanguageContext.jsx";

export default function Projects({ onSelectProject }) {
  const { lang, t } = useLanguage();

  return (
    <section id="proyek" className="section">
      <div className="container">
        <Reveal variant="head">
          <div className="section__head">
            <span className="section__num">03</span>
            <h2 className="section__title">{t.projects.title}</h2>
          </div>
        </Reveal>

        <div className="projects__grid">
          {PROJECTS.map((rawProject, i) => {
            const p = localizeProject(rawProject, lang);
            return (
              <Reveal key={p.idx} variant="zoom" delay={(i % 2) * 110 + Math.floor(i / 2) * 70}>
                <a
                  className="project-card"
                  href={`#project-${p.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (onSelectProject) onSelectProject(rawProject);
                  }}
                >
                  <div className="project-card__img">
                    <img
                      src={p.img}
                      alt={`${t.projects.imgAltPrefix} ${p.name}`}
                    />
                  </div>
                  <div className="project-card__body">
                    <div className="project-card__top">
                      <span>{p.idx}</span>
                      <span className="project-card__cta-label">
                        {t.projects.detailCta}
                      </span>
                    </div>
                    <h3 className="project-card__name">{p.name}</h3>
                    <p className="project-card__desc">{p.desc}</p>
                    <div className="project-card__tags">
                      {p.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </a>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
