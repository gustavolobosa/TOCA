import localFont from "next/font/local";
import type { ReactNode } from "react";

import { PublicFooter, PublicHeader } from "./public-navigation";
import styles from "@/app/page.module.css";

const instrument = localFont({
  src: "./fonts/instrument-sans-latin.woff2",
  weight: "400 700",
  display: "swap",
});

export function MarketingPage({ children, current }: { children: ReactNode; current?: "precios" }) {
  return <div className={`${instrument.className} ${styles.marketing}`}>
    <PublicHeader current={current ?? "inicio"} />
    {children}
    <PublicFooter marketing />
  </div>;
}
