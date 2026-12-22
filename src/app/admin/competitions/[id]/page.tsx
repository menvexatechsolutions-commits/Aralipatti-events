import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCategories, getCompetition, getPeople } from "@/lib/db/competitions";
import { CompetitionForm } from "../CompetitionForm";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const { id } = await params;
  const isNew = id === "new";

  const [categories, people, competition] = await Promise.all([
    getCategories(),
    getPeople(),
    isNew ? Promise.resolve(null) : getCompetition(id),
  ]);

  if (!isNew && !competition) notFound();

  return (
    <CompetitionForm
      competition={competition}
      categories={categories}
      organisers={people.filter((p) => (p.role === "organiser" || p.role === "admin") && p.is_active)}
    />
  );
}
