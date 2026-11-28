import Link from "next/link";
import { t } from "@/lib/messages";

export default function NotFoundPage() {
  return (
    <div className="space-y-3 py-10 text-center">
      <h1 className="text-xl font-semibold">{t("notFound.title")}</h1>
      <p className="text-muted-foreground">{t("notFound.description")}</p>
      <Link href="/" className="text-primary underline-offset-4 hover:underline">{t("notFound.home")}</Link>
    </div>
  );
}
