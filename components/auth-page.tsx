import Image from "next/image";
import Link from "next/link";
import { pacifico } from "./brand";
import wordmark from "@/public/images/toca.svg";
import styles from "./auth-page.module.css";

export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <main id="contenido" className={`${pacifico} ${styles.login}`}>
      <section className={styles.panel}>
        <div className={styles.content}>
          <Link className={styles.logo} href="/" aria-label="TOCA, volver al inicio">
            <Image src={wordmark} alt="TOCA" />
          </Link>
          {children}
        </div>
      </section>
      <figure className={styles.photo}>
        <Image
          src="/images/stand-en-uso.webp"
          alt="Un cliente acerca su celular al stand NFC de Café Nube."
          fill
          sizes="(max-width: 760px) 100vw, (max-aspect-ratio: 4/5) 640px, max(50vw, 100vh)"
        />
        <figcaption>Cada toque <span>cuenta.
          <svg viewBox="0 0 280 27" aria-hidden="true">
            <path d="M3 19C64 2 193-5 274 12c8 2 5 8-1 7C192 9 85 10 5 25c-5 1-7-4-2-6Z" />
          </svg>
        </span></figcaption>
      </figure>
    </main>
  );
}
