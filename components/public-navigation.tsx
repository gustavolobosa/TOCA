import Image from "next/image";
import Link from "next/link";
import wordmark from "@/public/images/toca.svg";
import styles from "@/app/page.module.css";

function Wordmark({ marketing }: { marketing?: boolean }) {
  return <Link className={styles.wordmark} href="/" aria-label="TOCA, inicio">
    {marketing ? <Image src={wordmark} alt="TOCA" /> : "TOCA"}
  </Link>;
}

export function PublicHeader({ current }: { current?: "inicio" | "precios" }) {
  return <>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <header className={styles.header}>
      <Wordmark marketing={!!current} />
      <nav aria-label="Navegación principal">
        <Link href="/#como-funciona">Cómo funciona</Link>
        <Link href="/precios" aria-current={current === "precios" ? "page" : undefined}>Precios</Link>
        {current && <Link href="/#preguntas">Preguntas frecuentes</Link>}
        <Link href="/ingresar" prefetch={false}>
          Ingresar
          {current && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 19 19 5M6 5h13v13" />
          </svg>}
        </Link>
      </nav>
    </header>
  </>;
}

export function PublicFooter({ marketing }: { marketing?: boolean }) {
  return <footer className={styles.footer}>
    <Wordmark marketing={marketing} />
    <span>Conecta. Cambia. Mide.</span>
  </footer>;
}
