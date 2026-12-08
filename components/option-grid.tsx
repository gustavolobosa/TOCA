import { GroupOrigin } from "./group-origin";
import Image from "next/image";
import type { DirectDestination, OptionButton, OptionIcon } from "@/lib/types";

type IconName = OptionIcon | Exclude<DirectDestination, "generic">;

export function OptionSymbol({ name }: { name: IconName }) {
  if (name === "google_review") return <Image src="/images/google-g.png" width={22} height={21} alt="" unoptimized />;
  const shapes = {
    link: <path d="m10 13 4-4M8 15l-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0M16 9l1-1a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0"/>,
    book: <><path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/></>,
    pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></>,
    whatsapp: <><path d="M21 11.6a9 9 0 0 1-13 8.1L3 21l1.4-4.8A9 9 0 1 1 21 11.6Z"/><path d="M8 7c-1.1.7-.7 3.4 1.8 6s5.3 3.5 6.7 1.5l.4-1-2.7-1.3-.9 1c-1.6-.7-2.5-1.6-3.2-3.1l.8-.9L9.8 7Z" fill="currentColor" stroke="none"/></>,
  };
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

export function OptionGrid({ buttons, slug, origin }: { buttons: OptionButton[]; slug?: string; origin?: string }) {
  const tiles = buttons.map(button => {
    const icon = button.type === "generic" ? button.icon : button.type;
    const content = <>
      <span className="option-symbol" data-icon={icon}><OptionSymbol name={icon} /></span>
      <strong>{button.title}</strong>
    </>;
    return slug
      ? <button key={button.id} className="option-tile" type="submit" name="button" value={button.id}>{content}</button>
      : <a key={button.id} className="option-tile" href={button.url} target="_blank" rel="noopener noreferrer">{content}</a>;
  });
  return <div className="options-public">
    <h1 className="wordmark">TOCA</h1>
    {slug ? <form className="option-grid" method="post" action={`/opciones/${slug}/abrir`}>{origin !== undefined && <GroupOrigin groupId={slug} origin={origin} />}{tiles}</form> : <div className="option-grid">{tiles}</div>}
  </div>;
}
