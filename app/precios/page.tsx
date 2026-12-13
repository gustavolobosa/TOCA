import type { Metadata } from "next";
import Link from "next/link";

import { MarketingPage } from "@/components/marketing-page";
import { checkoutEnabled } from "@/lib/checkout/config";
import { plans, pesos } from "@/lib/pricing";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Planes y precios por stand | TOCA",
  description: `Tu stand TOCA por ${pesos(plans.anual.monthlyNet)} + IVA al mes si pagas el año completo o ${pesos(plans.mensual.monthlyNet)} + IVA con pago mensual. Incluye tu logo, NFC, QR y panel de actividad.`,
};

const yearAtMonthlyRate = plans.mensual.total * plans.anual.months;
const savings = yearAtMonthlyRate - plans.anual.total;
const savingsPercent = Math.round(100 * savings / yearAtMonthlyRate);

export default function PricingPage() {
  const online = checkoutEnabled();

  return (
    <MarketingPage current="precios">
      <main id="contenido" className={styles.main}>
        <section className={styles.offer} aria-labelledby="planes">
          <header className={styles.intro}>
            <h1 id="planes">Elige cómo pagar tu stand</h1>
            <p>Ambos planes incluyen lo mismo. Con el plan anual ahorras <strong>{pesos(savings)} por stand</strong>, IVA incluido.</p>
          </header>

          <div className={styles.plans}>
            {(["mensual", "anual"] as const).map(id => {
              const plan = plans[id];
              const annual = id === "anual";
              return (
                <article key={id} className={styles.plan} data-annual={annual} aria-labelledby={`plan-${id}`}>
                  <h2 id={`plan-${id}`}>{plan.name}</h2>
                  {annual && <span className={styles.badge}>Ahorra un {savingsPercent}%</span>}
                  <p className={styles.price}><strong>{pesos(plan.monthlyNet)}</strong> + IVA / mes</p>
                  <p className={styles.total}>{annual ? `Un pago anual de ${pesos(plan.net)} + IVA` : "Paga un mes a la vez"}</p>
                  <p className={styles.terms}>{pesos(plan.total)} con IVA por stand al {plan.period}</p>
                  <ul className={styles.benefits}>
                    <li>Stand blanco con tu logo grabado</li>
                    <li>NFC y código QR configurados</li>
                    <li>Cambios de enlace sin costo extra</li>
                    <li>Panel de actividad y plano de NFC</li>
                  </ul>
                  {online ? (
                    <Link className={styles.action} href={`/comprar?plan=${id}`}>
                      Elegir {id} <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <a className={styles.action}
                      href={getWhatsAppUrl(`Hola, quiero contratar el plan ${id} de TOCA por ${pesos(plan.monthlyNet)} + IVA al mes por stand${annual ? `, en un pago anual de ${pesos(plan.total)} con IVA` : ""}.`)}
                      aria-label={`Consultar el plan ${id} por WhatsApp`}>
                      Consultar por WhatsApp <span aria-hidden="true">→</span>
                    </a>
                  )}
                </article>
              );
            })}
          </div>
          <p className={styles.note}>Precios en pesos chilenos por stand.{online && " La suscripción se renueva automáticamente al finalizar cada período."}</p>
        </section>

        <section className={styles.support} aria-labelledby="entrega">
          <h2 id="entrega">Diseño y entrega de tu stand</h2>
          <p>Envíanos tu logo por WhatsApp para coordinar el diseño y consultar las opciones de entrega.</p>
          <a href={getWhatsAppUrl("Hola, quiero coordinar el diseño y la entrega de mi stand TOCA.")}>Escríbenos por WhatsApp</a>
          <p className={styles.hours}>Atendemos todos los días de 09:00 a 18:00, hora de Chile. Respondemos en menos de 24 horas.</p>
        </section>
      </main>
    </MarketingPage>
  );
}
