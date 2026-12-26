"use client";

import { useRef } from "react";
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
import { useReadingPanel } from "@/components/reading/ReadingPanelProvider";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useFocusReturn } from "@/hooks/useFocusReturn";
import { useGuestReadingsMove } from "@/hooks/useGuestReadings";

/** Asks a person who just signed in whether to add this tab's guest readings to their account. */
export const GuestReadingsOffer = () => {
  const { t } = useLocale();
  const { step, count, email, isMoving, result, move, decline, askAgain } = useGuestReadingsMove();
  // Someone who was signed out while entering a reading first gets that back.
  const isAsking = !useReadingPanel().isOpen && step === "ask";
  const reminderButton = useRef<HTMLButtonElement>(null);
  const words = t.guestReadings;

  // The reminder takes the question's place, and the sign-in form it followed is gone.
  useFocusReturn(isAsking, () => reminderButton.current);

  const handleMove = async () => {
    const outcome = await move();
    if (outcome?.moved) toast.success(words.moved(outcome.moved, email));
  };

  if (step === "none") return null;

  if (step === "remind") {
    return (
      // Low, and closer to the page than the header is, so that the Overview still fits on a phone.
      <div className="border-b bg-card [&+main]:pt-2">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-3 px-4 text-[0.8125rem] leading-8 min-[380px]:text-sm min-[380px]:leading-8">
          <span>{words.reminder(count)}</span>
          <button
            ref={reminderButton}
            type="button"
            onClick={askAgain}
            className="group relative font-semibold text-primary outline-none before:absolute before:-inset-x-2 before:-inset-y-1.5"
          >
            {/* The outline goes around the words, not around the larger area that takes a tap. */}
            <span className="rounded-sm underline underline-offset-4 outline-2 outline-offset-2 outline-ring group-focus-visible:outline">
              {words.addToAccount}
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (!isAsking) return null;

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
            <Button onClick={handleMove} disabled={isMoving} className="min-h-12 rounded-xl text-base disabled:opacity-80">
              {isMoving ? words.moving : result ? words.tryAgain : words.add}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
