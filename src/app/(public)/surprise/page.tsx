import { getSurpriseTitle } from "@/modules/media/service";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SurprisePage() {
  const surprise = await getSurpriseTitle();
  if (surprise) {
    redirect(`/title/${surprise.id}`);
  }
  redirect("/");
}
