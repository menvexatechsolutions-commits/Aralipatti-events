"use client";

import { RoleHome } from "@/components/RoleHome";
import { useLang } from "@/i18n/LanguageProvider";

export function RoleHomeClient({ name, phone }: { name: string; phone: string }) {
  const { t } = useLang();
  return <RoleHome name={name} phone={phone} role="organiser" comingSoon={t.home.organiser} />;
}
