import type { Metadata } from "next";
import { NotAllowed } from "@/components/NotAllowed";
import { SpellingD2 } from "@/components/SpellingD2";
import { U2L15_LIST } from "@/lib/spelling/catalog";
import { loadSpellingStudy } from "@/lib/spelling/study-page";

export const metadata: Metadata = { title: "Prefix words | Mae's Lab" };
export const dynamic = "force-dynamic";

export default async function SpellingU2L15Page() {
  const study = await loadSpellingStudy(U2L15_LIST.id);
  if (!study || !study.user) return <NotAllowed />;
  return <SpellingD2 listId={study.list.id} testDate={study.testDate} daysLeft={study.daysLeft} preview={study.preview} rounds={study.rounds} />;
}
