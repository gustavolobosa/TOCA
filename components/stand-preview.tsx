"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import designs from "@/public/images/stands-personalizados.webp";
import stand from "@/public/images/stand-blanco.webp";
import styles from "@/app/page.module.css";

export function StandPreview() {
  const [finished, setFinished] = useState(false);
  const [logo, setLogo] = useState("");
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    const sync = () => {
      if (reduced.matches || player.ended || player.error) {
        setFinished(true);
      } else if (!visible || document.hidden) {
        player.pause();
      } else {
        void player.play().catch(error => {
          if (error.name !== "AbortError") setFinished(true);
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(player);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      player.pause();
    };
  }, [finished]);

  useEffect(() => {
    if (logo) return () => URL.revokeObjectURL(logo);
  }, [logo]);

  function preview(file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Elige una imagen PNG, JPG o WebP de hasta 5 MB.");
      return;
    }
    setError("");
    setLogo(URL.createObjectURL(file));
    setFinished(true);
  }

  return (
    <section className={styles.hero} aria-labelledby="presentacion">
      <div className={styles.heroCopy}>
        <h1 id="presentacion">Tu negocio,<br />a un <span>toque.
          <svg viewBox="0 0 280 27" aria-hidden="true">
            <path d="M3 19C64 2 193-5 274 12c8 2 5 8-1 7C192 9 85 10 5 25c-5 1-7-4-2-6Z" />
          </svg>
        </span></h1>
        <p>Grabamos tu logo en un stand NFC blanco. Tus clientes acercan el celular o escanean el QR para dejar una reseña, ver tu carta o escribirte.</p>
        <div className={styles.actions}>
          <Link className={`button button-primary ${styles.primary}`} href="/precios">
            Ver planes
            <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
              <path d="M3 12h17m-7-7 7 7-7 7" />
            </svg>
          </Link>
          <button className={styles.upload} type="button" onClick={() => picker.current?.click()}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9">
              <path d="M12 15V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
            </svg>
            {logo ? "Cambiar logo" : "Probar mi logo"}
          </button>
          <input type="file" hidden ref={picker} accept="image/png,image/jpeg,image/webp"
            onChange={event => {
              const file = event.target.files?.[0];
              if (file) preview(file);
              event.target.value = "";
            }} />
        </div>
        <div role="status" className={styles.status}>
          {error && <span>{error}</span>}
          {logo && <>Solo en este dispositivo. <button type="button" onClick={() => { setLogo(""); setError(""); }}>Quitar logo</button></>}
        </div>
      </div>

      <div className={styles.preview}>
        {!logo ? (
          <div className={`${styles.photo} ${styles.film}`}>
            <Image src={designs} alt="Stands del mismo tamaño con diseños de BOSA, Burros Churros y Café Nube."
              aria-hidden={!finished} loading="eager" unoptimized />
            {!finished && <>
              <video ref={video} width={960} height={960} muted playsInline preload="none"
                src="/videos/toca-demo.mp4" poster="/videos/toca-demo.webp"
                onEnded={() => setFinished(true)} onError={() => setFinished(true)}
                aria-label="Demostración de TOCA en Café Nube" aria-describedby="video-description" />
              <span className="sr-only" id="video-description">
                Un celular se acerca al stand NFC y abre las opciones de reseñas, carta, WhatsApp e Instagram.
                El panel muestra las aperturas por día, hora y ubicación en el plano de la cafetería.
              </span>
            </>}
          </div>
        ) : <>
          <Image src={stand} alt="Vista previa de tu logo sobre el stand blanco con NFC y código QR."
            className={styles.photo} unoptimized loading="eager" fetchPriority="high" />
          <svg className={styles.rays} viewBox="0 0 90 88" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" aria-hidden="true">
            <path d="M9 42Q13 24 22 8M32 56Q50 37 72 24M45 78Q64 72 84 73" />
          </svg>
          <div className={styles.print} aria-hidden="true">
            <Image src={logo} alt="" className={styles.business} width={660} height={440} unoptimized
              onError={() => {
                setLogo("");
                setError("No pudimos abrir esa imagen. Prueba con otra.");
              }} />
            <div className={styles.tap}>
              <svg viewBox="0 0 86 78" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                <g transform="rotate(12 30 40)">
                  <rect x="11" y="6" width="39" height="65" rx="7" /><path d="M26 14h9" />
                </g>
                <path d="M61 26q4 6 0 12m7-18q9 12 0 24m7-30q14 18 0 36" />
              </svg>
              Acerca tu<br />celular aquí
            </div>
            <Image className={styles.qr} src="/images/qr-demo.png" alt="" width={350} height={350} unoptimized />
          </div>
        </>}
      </div>
    </section>
  );
}
