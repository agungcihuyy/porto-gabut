import Reveal from "./Reveal.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

const PLAYLIST_URL =
  "https://open.spotify.com/playlist/0EwzZUUpmX29j1zlBDQziO?si=0439f7b4b98b4c70";
const PLAYLIST_ID = "0EwzZUUpmX29j1zlBDQziO";

export default function Playlist() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const embedSrc = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=${
    theme === "dark" ? 1 : 0
  }`;

  return (
    <section id="playlist" className="section">
      <div className="container">
        <Reveal variant="head">
          <div className="section__head">
            <span className="section__num">05</span>
            <h2 className="section__title">{t.playlist.title}</h2>
          </div>
        </Reveal>

        <div className="spotify__grid">
          <Reveal variant="left">
            <div className="spotify__intro">
              <p className="spotify__lead">{t.playlist.lead}</p>
              <a
                className="spotify__link"
                href={PLAYLIST_URL}
                target="_blank"
                rel="noreferrer"
              >
                {t.playlist.openSpotify}
              </a>
            </div>
          </Reveal>

          <Reveal variant="zoom" delay={140}>
            <div className="spotify-card">
              <div className="spotify-card__frame">
                <iframe
                  key={theme}
                  title={t.playlist.iframeTitle}
                  src={embedSrc}
                  loading="lazy"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
