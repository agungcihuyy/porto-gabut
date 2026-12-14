import Reveal from "./Reveal.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

/* baris pendidikan — pola baris pengalaman, tapi tanpa nomor:
   lubang kiri dipakai logo institusi (segrid dengan lingkaran) */
const EduRow = ({ item, delay = 0 }) => (
  <Reveal variant="left" delay={delay}>
    <article className="exp-row">
      <img className="edu-badge" src={item.logo} alt={item.alt} loading="lazy" />
      <div>
        <div className="exp-role">{item.role}</div>
        <div className="exp-metaline">
          <span className="exp-place">{item.place}</span>
          <i className="exp-dot" />
          <span className="exp-period">{item.period}</span>
        </div>
        <p className="exp-desc">{item.desc}</p>
      </div>
    </article>
  </Reveal>
);

/* baris pengalaman — nomor lingkaran + metaline tempat · periode */
const ExpRow = ({ item, index, delay = 0 }) => (
  <Reveal variant="right" delay={delay}>
    <article className="exp-row">
      <span className="exp-index">{String(index + 1).padStart(2, "0")}</span>
      <div>
        <div className="exp-role">{item.role}</div>
        <div className="exp-metaline">
          <span className="exp-place">{item.place}</span>
          <i className="exp-dot" />
          <span className="exp-period">{item.period}</span>
        </div>
        <p className="exp-desc">{item.desc}</p>
      </div>
    </article>
  </Reveal>
);

export default function Experience() {
  const { t } = useLanguage();

  return (
    <section id="pengalaman" className="section">
      <div className="container">
        <Reveal variant="head">
          <div className="section__head">
            <span className="section__num">04</span>
            <h2 className="section__title">{t.experience.title}</h2>
          </div>
        </Reveal>

        <div className="exp-grid">
          {/* --- kiri: pendidikan, baris bernomor + logo --- */}
          <div className="exp-col exp-col--edu">
            <Reveal variant="left">
              <h3 className="exp-sub">{t.experience.eduTitle}</h3>
            </Reveal>
            {t.experience.education.map((e, i) => (
              <EduRow key={e.logo + e.period} item={e} delay={i * 90} />
            ))}
          </div>

          {/* --- kanan: pengalaman, baris bernomor --- */}
          <div className="exp-col exp-col--exp">
            <Reveal variant="right">
              <h3 className="exp-sub">{t.experience.expTitle}</h3>
            </Reveal>
            {t.experience.experiences.map((e, i) => (
              <ExpRow key={e.period + i} item={e} index={i} delay={i * 80} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
