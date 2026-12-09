import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { MarketingPage } from "@/components/marketing-page";
import { checkoutEnabled } from "@/lib/checkout/config";
import { plans, pesos } from "@/lib/pricing";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Precios por NFC | TOCA",
  description: `TOCA desde ${pesos(plans.mensual.net)} + IVA al mes por NFC. Compara el pago mensual y anual. Incluye soporte acrílico, configuración y acceso al panel.`,
};

export default function PricingPage() {
  const online = checkoutEnabled();

  return (
    <MarketingPage current="precios">
      <main id="contenido" className={styles.main}>
        <header className={styles.intro}>
          <h1>Elige cómo pagar tu soporte TOCA.</h1>
          <p>Ambos planes incluyen el soporte acrílico con NFC, la configuración inicial y el panel para cambiar tu enlace y consultar las visitas.</p>
        </header>

        <div className={styles.comparison}>
          <section className={styles.sizes} aria-labelledby="tamanos">
            <Image className={styles.photo} src="/images/soportes-tamanos.webp" width={1050} height={700}
              sizes="(max-width: 760px) 37vw, (max-width: 1280px) 42vw, 510px"
              alt="Comparación de los tres tamaños del soporte acrílico TOCA." />
            <div className={styles.details}>
              <h2 id="tamanos">Tres tamaños, un mismo precio.</h2>
              <dl className={styles.measures}>
                <div><dt>S</dt><dd>8 × 8 cm</dd></div>
                <div><dt>M</dt><dd>12 × 12 cm</dd></div>
                <div><dt>L</dt><dd>11 × 14 cm</dd></div>
              </dl>
            </div>
          </section>
          <div>
            <section className={styles.plans} aria-label="Planes por soporte en pesos chilenos">
              {(["mensual", "anual"] as const).map((id) => {
                const plan = plans[id];
                return (
                  <article className={styles.plan} key={id} aria-labelledby={`plan-${id}`}>
                    <h2 id={`plan-${id}`}>{plan.name}</h2>
                    <p className={styles.price}>{pesos(plan.total)} <span>con IVA</span></p>
                    <p className={styles.total}>Por soporte al {plan.period}. Neto {pesos(plan.net)}.</p>
                    <p className={styles.terms}>
                      {id === "anual" ? "Pagas 10 meses y usas 12. Un cobro al año por adelantado." : "Paga un mes a la vez."}
                    </p>
                    {online ? (
                      <Link className={`button button-primary ${styles.action}`} href={`/comprar?plan=${id}`}>
                        Elegir plan {id}
                      </Link>
                    ) : (
                      <a className={`button button-primary ${styles.action}`}
                        href={getWhatsAppUrl(`Hola, quiero contratar el plan ${id} de TOCA: ${pesos(plan.net)} + IVA por NFC al ${plan.period}.`)}
                        aria-label={`Consultar el plan ${id} por WhatsApp`}>
                        Consultar por WhatsApp
                      </a>
                    )}
                  </article>
                );
              })}
            </section>
            <p className={styles.note}>
              Precios en pesos chilenos.{online && " La suscripción se renueva automáticamente al terminar cada período."}
            </p>
          </div>
        </div>
        <section className={styles.support} aria-labelledby="entrega">
          <h2 id="entrega">Diseño y entrega de tu soporte.</h2>
          <p>Elige uno de los diseños disponibles y consulta las opciones de entrega para tu comercio.</p>
          <a className={styles.contact} href={getWhatsAppUrl("Hola, quiero consultar los tamaños del soporte TOCA y las opciones de entrega para mi comercio.")}>
            Consultar tamaños y entrega por WhatsApp
          </a>
          <p className={styles.hours}>Atendemos todos los días de 09:00 a 18:00, hora de Chile. Respondemos en menos de 24 horas.</p>
        </section>
      </main>
    </MarketingPage>
  );
}
