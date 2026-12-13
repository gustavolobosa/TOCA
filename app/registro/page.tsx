import { notFound, redirect } from "next/navigation";
import { getAccount } from "@/lib/auth";
import { authReturnPath } from "@/lib/auth-return";
import { checkoutEnabled } from "@/lib/checkout/config";
import { AuthPage } from "@/components/auth-page";
import { RegistrationForm } from "./form";

export const metadata = { title: "Crear cuenta | TOCA", robots: { index: false, follow: false } };
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!checkoutEnabled()) notFound();
  const next = authReturnPath((await searchParams).next);
  const account = await getAccount();
  if (account?.profile.is_active) redirect(next);
  return <AuthPage><RegistrationForm next={next} /></AuthPage>;
}
