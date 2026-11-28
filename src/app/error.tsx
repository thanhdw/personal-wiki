"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[PAGE][RENDER] page failed to load", error);
  }, [error]);

  return (
    <div role="alert" className="space-y-3 py-10 text-center">
      <h1 className="text-xl font-semibold">{t("error.title")}</h1>
      <p className="text-muted-foreground">{t("error.description")}</p>
      <Button type="button" onClick={() => retry()}>{t("error.retry")}</Button>
    </div>
  );
}
