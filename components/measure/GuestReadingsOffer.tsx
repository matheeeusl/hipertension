"use client";

import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useGuestReadingsMove } from "@/hooks/useGuestReadings";

/** Asks a person who just signed in whether to add this tab's guest readings to their account. */
export const GuestReadingsOffer = () => {
  const { t } = useLocale();
  const { step, count, email, isMoving, result, move, decline, askAgain } = useGuestReadingsMove();
  const words = t.guestReadings;

  const handleMove = async () => {
    const outcome = await move();
    if (outcome?.moved) toast.success(words.moved(outcome.moved, email));
  };

  if (step === "none") return null;

  if (step === "remind") {
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b px-6 py-2 text-sm">
        <span>{words.reminder(count)}</span>
        <Button variant="outline" size="sm" onClick={askAgain}>
          {words.addToAccount}
        </Button>
      </div>
    );
  }

  const problems = result && [
    result.failed > 0 && words.failed(result.failed),
    result.inOtherAccount > 0 && words.inOtherAccount(result.inOtherAccount),
  ].filter(Boolean);
  const canMove = !result || result.failed > 0;

  return (
    <AlertDialog open onOpenChange={(open) => !open && decline()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isMoving ? words.moving : result ? words.notAllMoved : words.question(count)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {problems ? problems.join(" ") : words.explanation(email)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isMoving}>
            {canMove ? words.notNow : words.close}
          </AlertDialogCancel>
          {canMove && (
            <Button onClick={handleMove} disabled={isMoving}>
              {isMoving ? words.moving : result ? words.tryAgain : words.add}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
