import { useLanguage } from "../context/LanguageContext.jsx";

function Row({ items, ariaHidden = false, reverse = false }) {
  const seq = [...items, ...items];
  return (
    <div
      className={`marquee ${reverse ? "marquee--reverse" : ""}`}
      aria-hidden={ariaHidden}
    >
      <div className="marquee__track">
        {seq.map((item, i) => (
          <span key={i} className="marquee__item">
            {i % 2 === 0 ? item : <span className="fill">{item}</span>}
            <span className="star">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Strip teks bergerak — dua arah berlawanan */
export default function Marquee() {
  const { t } = useLanguage();
  return (
    <section>
      <Row items={t.marquee} />
      <Row items={t.marquee} reverse ariaHidden />
    </section>
  );
}
