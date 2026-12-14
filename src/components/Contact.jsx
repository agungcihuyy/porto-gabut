import { useEffect, useState } from "react";
import Reveal from "./Reveal.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import {
  GitHubIcon,
  LinkedInIcon,
  InstagramIcon,
  TikTokIcon,
} from "./SocialIcons.jsx";

const EMAIL = "agungpandu36@gmail.com";
const EMAIL_USER = "agungpandu36";
const EMAIL_DOMAIN = EMAIL.split("@")[1]; // "gmail.com"

const SOCIALS = [
  { label: "GitHub", href: "https://github.com/agungcihuyy", Icon: GitHubIcon },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/i-gusti-lanang-agung-wahyu-pandu-rangga-385029383/",
    Icon: LinkedInIcon,
  },
  {
    label: "Instagram",
    href: "https://instagram.com/gungpanduu_",
    Icon: InstagramIcon,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@agungcihuyy_",
    Icon: TikTokIcon,
  },
];

export default function Contact() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState("--:--:--");

  /* jam lokal live (WITA) — detak visual di panel info kontak */
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Makassar",
    });
    const tick = () => setClock(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard bisa diblokir browser — diabaikan */
    }
  };

  return (
    <section id="kontak" className="section contact">
      <div className="container">
        <Reveal variant="head" fast threshold={0.01} rootMargin="0px 0px 220px 0px">
          <div className="section__head">
            <span className="section__num">06</span>
            <h2 className="section__title">{t.contact.title}</h2>
          </div>
        </Reveal>

        <Reveal variant="clip" fast delay={30} threshold={0.01} rootMargin="0px 0px 220px 0px">
          <div className="contact__lead">
            <div className="contact__big">
              <div>{t.contact.headline}</div>
              <div className="contact__mail">
                <a href={`mailto:${EMAIL}`}>
                  <span className="contact__big-user">{EMAIL_USER}</span>
                  <span className="contact__big-domain">@{EMAIL_DOMAIN}</span>
                </a>
                <button
                  type="button"
                  className={`contact-copy${copied ? " copied" : ""}`}
                  onClick={copyEmail}
                  title={t.contact.copyTitle}
                  aria-live="polite"
                >
                  {copied ? t.contact.copiedLabel : t.contact.copyLabel}
                </button>
              </div>
            </div>
            {/* satu baris meta sunyi — basis, jam lokal live, respons */}
            <p className="contact__meta">
              Bali, Indonesia —{" "}
              <span className="contact__clock">{clock} WITA</span> ·{" "}
              {t.contact.responseMeta}
            </p>
          </div>
        </Reveal>

        <Reveal variant="up" fast delay={60} threshold={0.01} rootMargin="0px 0px 220px 0px">
          <div className="contact__row">
            <span>© 2026 Agung Pandu</span>

            <div className="contact__socials">
              <span className="contact__socials-label">{t.contact.findMe}</span>
              {SOCIALS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  title={label}
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
