import { useEffect } from "react";
import { useTheme } from "../context/ThemeContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { PROJECTS, localizeProject } from "../data/projects.js";

export default function ProjectDetail({ project, onBack, onSelectProject }) {
  const { toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const localized = localizeProject(project, lang);

  // Scroll to top saat halaman detail dimuat
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [project.id]);

  // Cari proyek sebelumnya dan berikutnya untuk pagination
  const currentIndex = PROJECTS.findIndex((p) => p.id === project.id);
  const prevProject =
    currentIndex > 0 ? PROJECTS[currentIndex - 1] : PROJECTS[PROJECTS.length - 1];
  const nextProject =
    currentIndex < PROJECTS.length - 1 ? PROJECTS[currentIndex + 1] : PROJECTS[0];

  return (
    <div className="project-detail">
      {/* --- Top Bar Navigasi Khusus Halaman Detail --- */}
      <header className="project-detail__nav">
        <div className="container project-detail__nav-inner">
          <button
            type="button"
            className="project-detail__back-btn"
            onClick={onBack}
            aria-label={t.projectDetail.backAria}
          >
            <span className="arrow">←</span>
            <span>{t.projectDetail.backLabel}</span>
          </button>

          <div className="project-detail__breadcrumb">
            <span>{t.projectDetail.breadcrumbPortfolio}</span>
            <span className="sep">/</span>
            <span>{t.projectDetail.breadcrumbProjects}</span>
            <span className="sep">/</span>
            <span className="current">{localized.name}</span>
          </div>

          <div className="project-detail__nav-right">
            <button
              type="button"
              className="lang-toggle"
              onClick={toggleLang}
              aria-label={t.nav.langAria}
              title={t.nav.langTitle}
            >
              <span className={lang === "id" ? "active" : ""}>ID</span>
              <span className="sep">/</span>
              <span className={lang === "en" ? "active" : ""}>EN</span>
            </button>

            <button
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={t.nav.themeAria}
              title={t.nav.themeAria}
            >
              <svg
                className="icon-sun"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <circle cx="12" cy="12" r="4.2" />
                <path
                  d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M4.9 19.1l1.9-1.9M17.2 6.8l1.9-1.9"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                className="icon-moon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path
                  d="M20 13.2A8.2 8.2 0 1 1 10.8 4 6.6 6.6 0 0 0 20 13.2Z"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* --- Main Content Halaman Detail --- */}
      <main className="project-detail__main">
        <div className="container">
          {/* Header Info Proyek */}
          <div className="project-detail__hero">
            <div className="project-detail__hero-top">
              <span className="project-detail__idx">
                {t.projectDetail.projectLabel} {localized.idx}{" "}
                <span className="dim">/ 0{PROJECTS.length}</span>
              </span>
              <span className="project-detail__category">
                {localized.category}
              </span>
            </div>

            <h1 className="project-detail__title">{localized.name}</h1>
            <p className="project-detail__subtitle">{localized.subtitle}</p>

            <div className="project-detail__badges">
              <span className="project-detail__status-badge">
                <i className="badge-dot" />
                {localized.status}
              </span>
              <span className="project-detail__year-badge">
                {localized.year}
              </span>
            </div>
          </div>

          {/* Gambar Utama / Showcase */}
          <div className="project-detail__preview">
            <div className="project-detail__preview-frame">
              <img
                src={localized.img}
                alt={`${t.projectDetail.screenshotAltPrefix} ${localized.name}`}
                className="project-detail__preview-img"
              />
            </div>
            <div className="project-detail__preview-caption">
              <span>
                {t.projectDetail.previewCaptionPrefix} · {localized.name}
              </span>
              <span className="format">{t.projectDetail.formatLabel}</span>
            </div>
          </div>

          {/* Grid Informasi & Spesifikasi */}
          <div className="project-detail__content-grid">
            {/* Kolom Kiri: Ulasan Proyek & Fitur */}
            <div className="project-detail__body">
              <section className="project-detail__section">
                <h2 className="project-detail__heading">
                  <span className="num">01.</span> {t.projectDetail.aboutHeading}
                </h2>
                <p className="project-detail__text">{localized.overview}</p>
                <p className="project-detail__text dim">{localized.desc}</p>
              </section>

              <section className="project-detail__section">
                <h2 className="project-detail__heading">
                  <span className="num">02.</span>{" "}
                  {t.projectDetail.featuresHeading}
                </h2>
                <ul className="project-detail__features-list">
                  {localized.features.map((feat, idx) => (
                    <li key={idx} className="project-detail__feature-item">
                      <span className="feature-check">✓</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Kolom Kanan: Spesifikasi, Teknologi, & Aksi */}
            <aside className="project-detail__sidebar">
              <div className="project-detail__card">
                <h3 className="project-detail__card-title">
                  {t.projectDetail.infoTitle}
                </h3>

                <dl className="project-detail__specs">
                  <div className="spec-item">
                    <dt>{t.projectDetail.specRole}</dt>
                    <dd>{localized.role}</dd>
                  </div>
                  <div className="spec-item">
                    <dt>{t.projectDetail.specCategory}</dt>
                    <dd>{localized.category}</dd>
                  </div>
                  <div className="spec-item">
                    <dt>{t.projectDetail.specYear}</dt>
                    <dd>{localized.year}</dd>
                  </div>
                  <div className="spec-item">
                    <dt>{t.projectDetail.specStatus}</dt>
                    <dd>{localized.status}</dd>
                  </div>
                  <div className="spec-item">
                    <dt>{t.projectDetail.specClient}</dt>
                    <dd>{localized.client}</dd>
                  </div>
                </dl>

                <div className="project-detail__tech-block">
                  <h4 className="tech-title">{t.projectDetail.techTitle}</h4>
                  <div className="project-detail__tags">
                    {localized.tags.map((tag) => (
                      <span key={tag} className="tag-pill">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="project-detail__actions">
                  <a
                    href={localized.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="project-detail__cta"
                  >
                    <span>{t.projectDetail.visitProject}</span>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        d="M7 17 17 7M9 7h8v8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </a>

                  <button
                    type="button"
                    className="project-detail__btn-outline"
                    onClick={onBack}
                  >
                    {t.projectDetail.backToOthers}
                  </button>
                </div>
              </div>
            </aside>
          </div>

          {/* Navigasi Antar Proyek (Sebelumnya / Selanjutnya) */}
          <nav
            className="project-detail__pagination"
            aria-label={t.projectDetail.paginationAria}
          >
            <button
              type="button"
              className="pagination-btn pagination-btn--prev"
              onClick={() => onSelectProject(prevProject)}
            >
              <span className="pagination-sub">
                {t.projectDetail.prevProject}
              </span>
              <span className="pagination-name">{prevProject.name}</span>
            </button>

            <button
              type="button"
              className="pagination-btn pagination-btn--next"
              onClick={() => onSelectProject(nextProject)}
            >
              <span className="pagination-sub">
                {t.projectDetail.nextProject}
              </span>
              <span className="pagination-name">{nextProject.name}</span>
            </button>
          </nav>
        </div>
      </main>
    </div>
  );
}
