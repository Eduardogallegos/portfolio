import { useEffect, useState } from "react";
import { parseFrontmatter, markdownToHtml } from "../utils/markdown";
import mensajeRaw from "../content/cuatro-meses.md?raw";
import "./CalendarUnlock.css";

// Mensaje por los 4 meses: se edita en src/content/cuatro-meses.md
const mensaje = (() => {
  const { data, content } = parseFrontmatter(mensajeRaw);
  return { title: data.title || "4 meses", firma: data.firma || "", html: markdownToHtml(content) };
})();

const AnniversaryMessage = () => (
  <div className="unlock-container unlock-message-container">
    <article className="unlock-card unlock-message">
      <div className="unlock-lock" aria-hidden="true">💌</div>
      <h1>{mensaje.title}</h1>
      <div
        className="unlock-message-body"
        dangerouslySetInnerHTML={{ __html: mensaje.html }}
      />
      {mensaje.firma && <p className="unlock-message-firma">— {mensaje.firma}</p>}
    </article>
  </div>
);

// 4 meses: 1 de diciembre de 2026, 12:00 a.m. en CDMX (UTC-6) = 06:00 UTC.
// Para probar en local: VITE_CALENDAR_UNLOCK_AT=2026-11-30T21:00:00Z npm run dev
const UNLOCK_AT = new Date(
  import.meta.env.VITE_CALENDAR_UNLOCK_AT || "2026-12-01T06:00:00Z",
);

const pad = (n) => String(n).padStart(2, "0");

const timeLeft = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
};

export const CalendarUnlock = ({ children }) => {
  const [now, setNow] = useState(() => Date.now());
  const remaining = UNLOCK_AT.getTime() - now;
  const unlocked = remaining <= 0;

  useEffect(() => {
    if (unlocked) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [unlocked]);

  // Desbloqueado: primero el mensaje de los 4 meses y luego el calendario.
  // Bloqueado: no se monta el calendario (ni se piden planes al backend).
  if (unlocked) {
    return (
      <>
        <AnniversaryMessage />
        {children}
      </>
    );
  }

  const { days, hours, minutes, seconds } = timeLeft(remaining);
  const units = [
    ...(days > 0 ? [{ value: days, label: days === 1 ? "día" : "días" }] : []),
    { value: pad(hours), label: "horas" },
    { value: pad(minutes), label: "min" },
    { value: pad(seconds), label: "seg" },
  ];

  return (
    <div className="unlock-container">
      <div className="unlock-card">
        <div className="unlock-lock" aria-hidden="true">🔒</div>
        <h1>Nuestro calendario</h1>
        <p className="unlock-legend">Desbloqueable a los 4 meses de relación 💕</p>

        <div className="unlock-countdown" role="timer" aria-live="off">
          {units.map((u, i) => (
            <div key={u.label} className="unlock-unit-wrap">
              {i > 0 && <span className="unlock-sep" aria-hidden="true">:</span>}
              <div className="unlock-unit">
                <span className="unlock-value">{u.value}</span>
                <span className="unlock-label">{u.label}</span>
              </div>
            </div>
          ))}
        </div>

        <p className="unlock-teaser">Y hay un mensaje esperándote 💌</p>
        <p className="unlock-date">1 de diciembre · 12:00 a.m.</p>
      </div>
    </div>
  );
};
