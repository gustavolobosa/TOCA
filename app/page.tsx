import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { ActivityDemo } from "@/components/activity-demo";
import { MarketingPage } from "@/components/marketing-page";
import { OptionSymbol } from "@/components/option-grid";
import { StandPreview } from "@/components/stand-preview";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "TOCA | Stands NFC personalizados con tu logo",
  description: "Conecta a tus clientes con tu carta, reseñas de Google, Instagram o WhatsApp. Personaliza tu stand NFC con QR, cambia el enlace y mide las visitas.",
};

const destinations = [
  ["google_review", "Reseñas de Google", "Google"],
  ["instagram", "Instagram"],
  ["whatsapp", "WhatsApp"],
  ["book", "Carta digital", "Carta"],
  ["link", "Tu sitio web", "Web"],
] as const;

export default function HomePage() {
  return <MarketingPage>
    <main id="contenido">
      <StandPreview />

      <ul className={styles.destinations} aria-label="Destinos que puedes conectar">
        {destinations.map(([icon, label, short]) => <li key={icon}>
          <span data-icon={icon}><OptionSymbol name={icon} /></span>
          {short ? <><span className={styles.full}>{label}</span><span className={styles.short}>{short}</span></> : label}
        </li>)}
      </ul>

      <section id="como-funciona" className={styles.split} aria-labelledby="funciona">
        <Image className={styles.cafe} src="/images/stand-en-uso.webp" width={1254} height={1254}
          sizes="(max-width: 760px) 92vw, (max-width: 1440px) 42vw, 600px"
          alt="Una persona acerca el celular al stand personalizado de Café Nube en el mesón." />
        <div>
          <h2 id="funciona">¿Cómo funciona?</h2>
          <ol className={styles.steps}>
            <li><h3>Nos envías tu logo</h3><p>Diseñamos tu stand, grabamos tu marca y configuramos el enlace que elijas.</p></li>
            <li><h3>Lo pones en tu mesón</h3><p>Tu cliente acerca el celular al stand o escanea el QR. El enlace se abre sin instalar una app.</p></li>
            <li><h3>Cambias el enlace cuando quieras</h3><p>Hoy puedes mostrar tu carta y mañana pedir reseñas de Google. Lo ajustas desde tu panel con el mismo stand.</p></li>
          </ol>
        </div>
      </section>

      <section id="actividad" className={styles.activity} aria-labelledby="titulo-actividad">
        <div className={styles.showcase}>
          <header>
            <h2 id="titulo-actividad">Descubre lo que pasa después de cada toque.</h2>
            <p>Elige uno o varios días y toca un NFC en el plano para explorar sus aperturas.</p>
            <Link className={`button button-primary ${styles.primary}`} href="/precios">Ver planes</Link>
          </header>
          <ActivityDemo />
        </div>
      </section>

      <section id="preguntas" className={styles.split} aria-labelledby="dudas">
        <div>
          <h2 id="dudas">Preguntas frecuentes</h2>
          <a className={styles.contact} href={getWhatsAppUrl()}><OptionSymbol name="whatsapp" /> Escríbenos por WhatsApp</a>
          <p className={styles.hours}>Atendemos todos los días de 09:00 a 18:00, hora de Chile. Respondemos en menos de 24 horas.</p>
        </div>
        <div className={styles.faq}>
          <details>
            <summary>¿Qué incluye mi plan?</summary>
            <p>Incluye el stand blanco con NFC y QR, el diseño con tu logo, la configuración inicial y el acceso al panel. <Link href="/precios">Compara el plan mensual y el anual.</Link></p>
          </details>
          <details>
            <summary>¿Y si el celular no tiene NFC?</summary>
            <p>Tu cliente puede escanear el código QR con la cámara del celular para abrir el mismo enlace.</p>
          </details>
          <details>
            <summary>¿Puedo cambiar el destino sin pagar extra?</summary>
            <p>Sí. Edita el enlace en tu panel y guarda los cambios. El NFC y el código QR del stand seguirán funcionando con el nuevo destino.</p>
          </details>
          <details>
            <summary>¿Qué cuenta como una visita?</summary>
            <p>Cada apertura del enlace cuenta como una visita. Una misma persona puede abrirlo varias veces. El panel no confirma si dejó una reseña o envió un mensaje.</p>
          </details>
        </div>
      </section>
    </main>
  </MarketingPage>;
}
