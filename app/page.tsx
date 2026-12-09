import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { MarketingPage } from "@/components/marketing-page";
import { TrafficPlot } from "@/components/traffic-plot";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "TOCA | Conecta tu comercio con un toque",
  description: "Conecta a tus clientes con tus redes, WhatsApp o reseñas de Google. Cambia el destino de tu NFC y consulta sus visitas desde TOCA.",
};

const exampleDates = Array.from({ length: 30 }, (_, index) => `2026-04-${String(index + 1).padStart(2, "0")}`);
const exampleSeries = [
  { id: "caja", label: "Caja", color: "#2458d3", values: [18, 21, 25, 24, 23, 28, 32, 35, 40, 45, 43, 42, 48, 52, 57, 63, 69, 67, 65, 71, 77, 84, 88, 92, 98, 96, 102, 108, 114, 120] },
  { id: "meson", label: "Mesón", color: "#13795b", values: [8, 10, 11, 13, 15, 14, 13, 17, 20, 23, 26, 27, 26, 25, 30, 34, 37, 40, 43, 42, 40, 44, 48, 51, 54, 52, 56, 59, 62, 65] },
];

export default function HomePage() {
  return <MarketingPage>
    <main id="contenido">
      <section className={styles.hero} aria-labelledby="presentacion">
        <div className={styles.heroCopy}>
          <h1 id="presentacion">Las reseñas de Google empiezan en tu mesón.</h1>
          <p>Tu cliente acerca el celular al soporte TOCA y abre el enlace para dejar su reseña.</p>
          <div className={styles.actions}>
            <Link className={`button button-primary ${styles.primary}`} href="/precios">Ver planes</Link>
            <a className={styles.textLink} href="#como-funciona">Cómo funciona</a>
          </div>
        </div>
        <figure className={styles.product}>
          <Image src="/images/toca-en-uso.png" width={1536} height={1024}
            alt="Soporte acrílico en el mesón junto a un celular con una reseña de Google abierta."
            sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1440px) 53vw, 700px"
            loading="eager" fetchPriority="high" />
          <figcaption>Soporte acrílico con NFC incluido.</figcaption>
        </figure>
      </section>

      <section id="como-funciona" className={styles.how} aria-labelledby="cambio">
        <div className={styles.split}>
          <div className={styles.sectionCopy}>
            <h2 id="cambio">El mismo soporte, otro destino.</h2>
            <p>Cambia el enlace desde tu panel, sin costo extra. El soporte se queda en el mesón y tu cliente lo usa sin instalar una app.</p>
          </div>
          <div className={styles.demo}>
            <h3>Ejemplo de cambio de enlace</h3>
            <dl>
              <div><dt>Antes</dt><dd>Reseñas de Google</dd></div>
              <div><dt>Ahora</dt><dd>WhatsApp del local</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section className={styles.activity} aria-labelledby="actividad">
        <div className={styles.split}>
          <div className={styles.sectionCopy}>
            <h2 id="actividad">¿Qué soporte usan más tus clientes?</h2>
            <p>Compara cuántas veces se abrió el enlace desde la caja y desde el mesón.</p>
          </div>
          <div className={styles.chart}>
            <p>Ejemplo de aperturas del enlace</p>
            <TrafficPlot dates={exampleDates} series={exampleSeries} />
          </div>
        </div>
      </section>

      <section className={styles.contact} aria-labelledby="incluye">
        <div className={styles.sectionCopy}>
          <h2 id="incluye">Listo para tu comercio.</h2>
          <p>Tu plan incluye el soporte acrílico, el diseño y la configuración inicial.</p>
          <Link className={styles.textLink} href="/precios">Ver tamaños y precios</Link>
        </div>
        <div className={styles.support}>
          <h3>¿Tienes dudas?</h3>
          <p>Atendemos todos los días de 09:00 a 18:00, hora de Chile. Respondemos en menos de 24 horas.</p>
          <a className={styles.textLink} href={getWhatsAppUrl()}>Escríbenos por WhatsApp</a>
        </div>
      </section>
    </main>
  </MarketingPage>;
}
