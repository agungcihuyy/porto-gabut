import { useState } from "react";
import Reveal from "./Reveal.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

function Portrait({ altText, emptyText }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="about__photo">
      <img
        src="/images/about1.jpeg"
        alt={altText}
        onError={(e) => {
          // fallback ke placeholder bila foto belum disediakan
          if (!e.currentTarget.dataset.fb) {
            e.currentTarget.dataset.fb = "1";
            e.currentTarget.src = "/images/portrait.svg";
          } else {
            setFailed(true);
          }
        }}
        style={failed ? { display: "none" } : undefined}
      />
      {failed && <div className="about__photo-empty">{emptyText}</div>}
      <figcaption className="about__photo-tag">
        Agung Pandu
        <span>— Bali, Indonesia</span>
      </figcaption>
    </figure>
  );
}

export default function About() {
  const { t } = useLanguage();

  return (
    <section id="tentang" className="section">
      <div className="container">
        <Reveal variant="head">
          <div className="section__head">
            <span className="section__num">01</span>
            <h2 className="section__title">{t.about.title}</h2>
          </div>
        </Reveal>

        <div className="about__grid">
          <Reveal variant="left" className="about__photo-wrap">
            <Portrait
              altText={t.about.photoAlt}
              emptyText={t.about.photoEmpty}
            />
          </Reveal>

          <div>
            <Reveal variant="right" delay={80}>
              <div className="about__text">
                <p>
                  {t.about.p1Before}
                  <strong>{t.about.p1Strong}</strong>
                  {t.about.p1After}
                </p>
                <p>
                  {t.about.p2Before}
                  <strong>{t.about.p2Strong}</strong>
                  {t.about.p2After}
                </p>
                <p>{t.about.p3}</p>
              </div>
            </Reveal>

            <Reveal variant="zoom" delay={180}>
              <div className="about__stats">
                {t.about.stats.map((st) => (
                  <div className="about__stat" key={st.s}>
                    <b>{st.b}</b>
                    <span>{st.s}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
