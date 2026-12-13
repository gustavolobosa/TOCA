import type { ReactNode } from "react";

import { pacifico } from "./brand";
import { PublicFooter, PublicHeader } from "./public-navigation";
import styles from "@/app/page.module.css";

export function MarketingPage({ children, current }: { children: ReactNode; current?: "precios" }) {
  return <div className={`${pacifico} ${styles.marketing}`}>
    <PublicHeader current={current ?? "inicio"} />
    {children}
    <PublicFooter marketing />
  </div>;
}
