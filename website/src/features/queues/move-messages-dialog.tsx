import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouteContext } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MutationErrorAlert } from "@/components/shared/mutation-error-alert";
import { useResetOnClose } from "@/components/shared/use-reset-on-close";
import { buildMoveMessagesShovel } from "@/domains/extensions/shovels/shovel-parameter-api";
import { useSaveShovel } from "@/domains/extensions/shovels/shovel-parameter-query";

type MoveMessagesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vhost: string;
  sourceQueue: string;
  queueType?: string;
};

function safeName(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-|-$/g, "") || "queue"
  );
}

export function MoveMessagesDialog({
  open,
  onOpenChange,
  vhost,
  sourceQueue,
  queueType,
}: MoveMessagesDialogProps) {
  const { t } = useTranslation();
  const { apiClient } = useRouteContext({ from: "__root__" });
  const save = useSaveShovel(apiClient);
  const [destination, setDestination] = useState("");
  const target = destination.trim();
  const invalidDestination = !target || target === sourceQueue;

  useResetOnClose(open, () => {
    setDestination("");
  });

  const submit = () => {
    if (invalidDestination) return;
    save.mutate(
      {
        vhost,
        name: `rabbitlens-move-${safeName(sourceQueue)}-${Date.now()}`,
        value: buildMoveMessagesShovel(sourceQueue, target, queueType),
      },
      {
        onSuccess: () => {
          setDestination("");
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("queues.moveMessages")}</DialogTitle>
          <DialogDescription>
            {t("queues.moveMessagesDescription", { queue: sourceQueue })}
          </DialogDescription>
        </DialogHeader>
        <MutationErrorAlert error={save.error} />
        <div className="space-y-2">
          <Label htmlFor="move-destination">{t("queues.destinationQueue")}</Label>
          <Input
            id="move-destination"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            disabled={save.isPending}
            required
            aria-invalid={target === sourceQueue}
            aria-describedby="move-destination-hint"
          />
          <p id="move-destination-hint" className="text-xs text-muted-foreground">
            {t("queues.differentDestination", { queue: sourceQueue })}
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={save.isPending || invalidDestination}>
            {t("queues.moveMessages")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
