export function Icon({ name, className = "" }: { name: "chart" | "users" | "chevron" | "more" | "copy" | "info" | "card" | "nfc" | "tag" | "eye" | "eye-off" | "folder" | "edit" | "search" | "filter" | "plus"; className?: string }) {
  return <svg className={`icon ${className}`} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "folder" && <path d="M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>}
    {name === "edit" && <path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z"/>}
    {name === "search" && <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>}
    {name === "filter" && <path d="M3 7h18M6 12h12m-9 5h6"/>}
    {name === "plus" && <path d="M12 5v14M5 12h14"/>}
    {name === "chart" && <><path d="M5 20V11M12 20V4M19 20V8" /></>}
    {name === "users" && <><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>}
    {name === "chevron" && <path d="m9 5 7 7-7 7" />}
    {name === "more" && <><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></>}
    {name === "copy" && <><rect x="8" y="7" width="12" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" /></>}
    {name === "info" && <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>}
    {name === "card" && <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h3" /></>}
    {name === "nfc" && <><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 9a5 5 0 0 1 0 6M12 7a8 8 0 0 1 0 10M8 12h.01" /></>}
    {name === "tag" && <><path d="M3 3h7l11 11-7 7L3 10V3Z" /><circle cx="7.5" cy="7.5" r="1" /></>}
    {name === "eye" && <><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>}
    {name === "eye-off" && <><path d="M3 3l18 18M10 6.2a10.7 10.7 0 0 1 2-.2c6.4 0 10 6 10 6a15 15 0 0 1-2.5 2.9M6.5 7.7A15.3 15.3 0 0 0 2 12s3.6 6 10 6a10.7 10.7 0 0 0 4.4-1" /></>}
  </svg>;
}
