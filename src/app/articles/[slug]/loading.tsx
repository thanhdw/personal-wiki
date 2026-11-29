import { PageSkeleton } from "@/components/page-skeleton";
import { t } from "@/lib/messages";

export default function Loading() {
  return <PageSkeleton label={t("loading.label")} />;
}
