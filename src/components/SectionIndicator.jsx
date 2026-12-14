import { useEffect, useState } from "react";
import { useActiveSection } from "../hooks/useActiveSection.js";
import { goToSection } from "../hooks/useGoToSection.js";
import { useLanguage } from "../context/LanguageContext.jsx";

/**
 * Indikator posisi halaman:
 * 1. progress bar tipis di atas
 * 2. navigasi titik vertikal di tepi kanan (klik untuk pindah section)
 */
export default function SectionIndicator() {
  const active = useActiveSection();
  const { t } = useLanguage();
  const [progress, setProgress] = useState(0);

  const sections = [
    { id: "beranda", label: t.sideNav.home },
    { id: "tentang", label: t.sideNav.about },
    { id: "keahlian", label: t.sideNav.skills },
    { id: "proyek", label: t.sideNav.projects },
    { id: "pengalaman", label: t.sideNav.experience },
    { id: "playlist", label: t.sideNav.playlist },
    { id: "kontak", label: t.sideNav.contact },
  ];

  useEffect(() => {
    const onScroll = () => {
      const total = document.body.scrollHeight - window.innerHeight;
      setProgress(total > 0 ? window.scrollY / total : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <>
      <div className="progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>

      <nav className="side-nav" aria-label={t.sideNav.aria}>
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className={active === s.id ? "active" : ""}
            aria-label={s.label}
            onClick={(e) => {
              e.preventDefault();
              goToSection(`#${s.id}`);
            }}
          >
            <span className="side-nav__label">{s.label}</span>
            <i />
          </a>
        ))}
      </nav>
    </>
  );
}
