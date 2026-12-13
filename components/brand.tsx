import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import wordmark from "@/public/images/toca.svg";

const instrument = localFont({
  src: "./fonts/instrument-sans-latin.woff2",
  weight: "400 700",
  display: "swap",
});

export const pacifico = `pacifico ${instrument.className}`;

export function PanelLogo() {
  return <Link className="panel-logo" href="/panel/actividad" aria-label="TOCA, actividad">
    <Image src={wordmark} alt="TOCA" />
  </Link>;
}
