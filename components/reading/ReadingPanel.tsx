"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CategoryLabel } from "@/components/shared/CategoryLabel";
import { ChoiceGroup } from "@/components/shared/ChoiceGroup";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useFocusReturn } from "@/hooks/useFocusReturn";
import { usePagePath } from "@/hooks/usePagePath";
import { useToday } from "@/hooks/useToday";
import { useVisibleArea } from "@/hooks/useVisibleArea";
import type { Reading, ReadingChanges, ReadingDestination } from "@/interfaces/Reading";
import type { Translations } from "@/locales/en";
import { cn } from "@/lib/utils";
import { formatMoment, fromTimeField, toTimeField } from "@/utils/formatDate";
import {
  categoryOf,
  changedValue,
  NOTES_MAX_LENGTH,
  toFieldText,
  toStoredValue,
  typeUnit,
  unitLabel,
  valueFields,
  valueLimits,
  valueOf,
  valueProblem,
  valueText,
  type MeasurementType,
  type TemperatureUnit,
  type ValueField,
} from "@/utils/measurementTypes";
import { newId } from "@/utils/newId";

type Field = ValueField | "recorded_at" | "notes";
type Problem = "number" | "range" | "missing" | "future" | "long";

/** What is in the fields. Values stay when another type is chosen, in case the person comes back. */
interface Draft {
  values: Partial<Record<ValueField, string>>;
  /** Undefined means now, for as long as the person doesn't choose a time. */
  time: string | undefined;
  notes: string;
}

const draftOf = (
  type: MeasurementType,
  reading: Reading | undefined,
  unit: TemperatureUnit,
): Draft =>
  reading
    ? {
        values: Object.fromEntries(
          valueFields[type].map((field) => [
            field,
            toFieldText(field, valueOf(reading, field), unit),
          ]),
        ),
        time: toTimeField(new Date(reading.recorded_at)),
        notes: reading.notes ?? "",
      }
    : { values: {}, time: undefined, notes: "" };

const problemText = (t: Translations, field: Field, problem: Problem, unit: TemperatureUnit) => {
  if (problem === "missing") return t.panel.timeMissing;
  if (problem === "future") return t.panel.timeFuture;
  if (field === "notes" || field === "recorded_at") return t.validation.notesMax(NOTES_MAX_LENGTH);
  const name = t.validation.names[field];
  const { min, max, decimals } = valueLimits(field, unit);
  return problem === "number"
    ? t.validation.number(name, decimals)
    : t.validation.range(name, min, max, unitLabel(field, unit));
};

/** The current minute as a time field shows it. Stands still while paused. */
const useNow = (paused: boolean): string => {
  const [now, setNow] = useState(() => toTimeField(new Date()));
  useEffect(() => {
    if (paused) return;
    const update = () => setNow(toTimeField(new Date()));
    update();
    const timer = setInterval(update, 5_000);
    // Timers stop while a phone sleeps.
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [paused]);
  return now;
};

const control =
  "mt-1 block w-full min-w-0 rounded-lg border border-input bg-field px-3 aria-[invalid=true]:border-destructive";

interface FieldProps {
  id: string;
  label: string;
  problem: string | undefined;
  className?: string;
  children: ReactNode;
}

/** A label, its control and what is wrong with it. The control names `${id}-problem` as its description. */
const LabelledField = ({ id, label, problem, className, children }: FieldProps) => (
  <div className={className}>
    <label htmlFor={id} className="text-sm">
      {label}
    </label>
    {children}
    {problem && (
      <p id={`${id}-problem`} className="mt-1 text-sm text-destructive">
        {problem}
      </p>
    )}
  </div>
);

interface Props {
  /** Where to save, edit and delete. */
  destination: ReadingDestination;
  /** The type of the reading, or the one to start with for a new reading. */
  type: MeasurementType;
  /** The reading to edit. Without it, the panel adds one. */
  reading?: Reading;
  /**
   * The person was signed out by the server. Nothing that was entered shows until it
   * is false again, only a message in `noticePlace` if there is something to come back to.
   */
  isInterrupted: boolean;
  noticePlace: HTMLElement | null;
  onAdded?: (type: MeasurementType) => void;
  onClose: () => void;
  /** Where the keyboard goes afterwards if the place it came from is gone. */
  returnTo: () => HTMLElement | null | undefined;
}

/** Says that signing in again brings back what wasn't confirmed. Never says what that is. */
const InterruptedNotice = ({ text, onDiscard }: { text: string; onDiscard: () => void }) => {
  const { t } = useLocale();
  const notice = useRef<HTMLDivElement>(null);
  const path = usePagePath();
  // The page may be scrolled, and the sign-in form then takes its place.
  useEffect(() => {
    // Not returned: some browsers give a promise, which React would call as a clean-up.
    notice.current?.scrollIntoView?.({ block: "nearest" });
  }, [path]);
  return (
    // The margin is the height of the header, which stays on top.
    <div ref={notice} className="scroll-mt-28 border-b bg-card">
      <div className="mx-auto max-w-4xl px-4 pb-1 pt-3">
        <p role="alert">{text}</p>
        <button
          type="button"
          onClick={onDiscard}
          className="min-h-11 font-semibold text-primary underline underline-offset-4"
        >
          {t.panel.discard}
        </button>
      </div>
    </div>
  );
};

/** Adds, edits or deletes one reading of any type. Mount it to open it. */
export const ReadingPanel = ({
  destination,
  type: startType,
  reading,
  isInterrupted,
  noticePlace,
  onAdded,
  onClose,
  returnTo,
}: Props) => {
  const { t, locale } = useLocale();
  // The unit the values are being typed in, even if it is changed in another tab meanwhile.
  const [unit] = useState(useTemperatureUnit().unit);
  const today = useToday();
  const visibleArea = useVisibleArea();
  const ids = useId();
  const content = useRef<HTMLDivElement>(null);
  const controls = useRef<Partial<Record<Field, HTMLElement | null>>>({});

  const [type, setType] = useState(startType);
  const [initial] = useState(() => draftOf(startType, reading, unit));
  const [draft, setDraft] = useState(initial);
  const [problems, setProblems] = useState<Partial<Record<Field, Problem>>>({});
  const [busy, setBusy] = useState<"saving" | "deleting">();
  const [failed, setFailed] = useState<"save" | "delete">();
  const [question, setQuestion] = useState<"delete" | "discard">();

  // A new reading left at "now" was taken when Save was first pressed, however often it takes.
  const [firstTried, setFirstTried] = useState<string>();
  const [isChoosingTime, setIsChoosingTime] = useState(false);
  const now = useNow(isChoosingTime);
  const time = draft.time ?? (firstTried ? toTimeField(new Date(firstTried)) : now);

  // What earlier attempts may have saved without the app hearing back.
  const [id] = useState(newId);
  const triedTypes = useRef(new Set<MeasurementType>());
  const triedChanges = useRef(new Set<keyof ReadingChanges>());

  useFocusReturn(!isInterrupted, returnTo);
  useFocusReturn(question !== undefined);

  // The panel gets lower when the keyboard opens, which can hide the field being typed in.
  useEffect(() => {
    const active = document.activeElement;
    if (visibleArea && content.current?.contains(active)) active?.scrollIntoView({ block: "nearest" });
  }, [visibleArea]);

  // On a small screen the message can be below what is visible.
  const failureMessage = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (failed) failureMessage.current?.scrollIntoView?.({ block: "nearest" });
  }, [failed, isInterrupted]);

  const fields: Field[] = [...valueFields[type], "recorded_at", "notes"];

  const problemOf = (field: Field, { values, time, notes }: Draft): Problem | undefined => {
    if (field === "notes") {
      return notes !== initial.notes && notes.length > NOTES_MAX_LENGTH ? "long" : undefined;
    }
    if (field === "recorded_at") {
      if (time === initial.time) return undefined;
      const at = fromTimeField(time!);
      if (!at) return "missing";
      return at.getTime() > Date.now() ? "future" : undefined;
    }
    return valueProblem(field, values[field] ?? "", unit, reading && valueOf(reading, field));
  };

  const change = (field: Field, next: Draft) => {
    if (busy) return;
    setDraft(next);
    // A message goes away once its field is right. New ones wait until Save.
    if (problems[field]) setProblems({ ...problems, [field]: problemOf(field, next) });
  };

  const isTouched =
    draft.time !== initial.time ||
    draft.notes !== initial.notes ||
    Object.entries(draft.values).some(
      ([field, text]) => text !== (initial.values[field as ValueField] ?? ""),
    );

  const hasNothingToLose = !isTouched && !busy && !failed;
  useEffect(() => {
    if (!isInterrupted) return;
    if (hasNothingToLose) onClose();
    setQuestion(undefined);
    // The reading was taken before this, not when the person is back.
    setFirstTried((at) => at ?? new Date().toISOString());
    // Only what was true when it happened matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInterrupted]);

  const add = async () => {
    const at = firstTried ?? new Date().toISOString();
    setFirstTried(at);

    // An attempt as another type may have been saved, and this is meant to replace it.
    for (const tried of triedTypes.current) {
      if (tried === type) continue;
      await destination.remove(tried, id);
      triedTypes.current.delete(tried);
    }
    triedTypes.current.add(type);
    await destination.add(type, id, {
      ...Object.fromEntries(
        valueFields[type].map((field) => [field, toStoredValue(field, draft.values[field]!, unit)]),
      ),
      notes: draft.notes,
      recorded_at: draft.time === undefined ? at : fromTimeField(draft.time)!.toISOString(),
    });
    toast.success(t.panel.added);
    onAdded?.(type);
  };

  const edit = async (reading: Reading) => {
    const changes: ReadingChanges = {};
    for (const field of valueFields[type]) {
      Object.assign(changes, changedValue(field, draft.values[field]!, valueOf(reading, field), unit));
    }
    if (draft.notes !== initial.notes) changes.notes = draft.notes;
    // The field has no seconds, so an untouched time must not be sent.
    if (draft.time !== initial.time) changes.recorded_at = fromTimeField(draft.time!)!.toISOString();

    // Something changed back since an earlier attempt may have been saved by it.
    const original: ReadingChanges = { ...reading, notes: initial.notes };
    for (const tried of triedChanges.current) {
      if (!(tried in changes)) Object.assign(changes, { [tried]: original[tried] });
    }
    const changed = Object.keys(changes) as (keyof ReadingChanges)[];
    if (changed.length === 0) return;

    changed.forEach((key) => triedChanges.current.add(key));
    await destination.edit(type, reading.id, changes);
    toast.success(t.panel.edited);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const found = Object.fromEntries(fields.map((field) => [field, problemOf(field, draft)]));
    const firstWrong = fields.find((field) => found[field]);
    // At once, so that a screen reader finds the message when the field gets the focus.
    flushSync(() => setProblems(found));
    if (firstWrong) {
      controls.current[firstWrong]?.focus();
      return;
    }

    setBusy("saving");
    setFailed(undefined);
    try {
      await (reading ? edit(reading) : add());
      onClose();
    } catch {
      setFailed("save");
      setBusy(undefined);
    }
  };

  const remove = async () => {
    if (busy || !reading) return;
    setBusy("deleting");
    setFailed(undefined);
    try {
      await destination.remove(type, reading.id);
      toast.success(t.panel.deleted);
      onClose();
    } catch {
      setFailed("delete");
      setBusy(undefined);
    }
  };

  const close = () => {
    if (busy) return;
    if (isTouched) setQuestion("discard");
    else onClose();
  };

  /** What every control has: its place in the form, and its message for screen readers. */
  const attributes = (field: Field) => ({
    id: `${ids}-${field}`,
    ref: (element: HTMLElement | null) => {
      controls.current[field] = element;
    },
    readOnly: busy !== undefined,
    "aria-invalid": problems[field] !== undefined,
    "aria-describedby": problems[field] && `${ids}-${field}-problem`,
  });
  const labelled = (field: Field, label: string) => ({
    id: `${ids}-${field}`,
    label,
    problem: problems[field] && problemText(t, field, problems[field], unit),
  });

  const valueLabels: Record<ValueField, string> = {
    systolic_pressure: t.panel.systolic,
    diastolic_pressure: t.panel.diastolic,
    weight: `${t.measurementTypes.weight} (${unitLabel("weight")})`,
    temperature: `${t.measurementTypes.temperature} (${unitLabel("temperature", unit)})`,
  };
  const typeNames: Record<MeasurementType, string> = {
    bloodPressure: t.nav.pressure,
    weight: t.nav.weight,
    temperature: t.nav.temperature,
  };
  const failure =
    failed &&
    (destination.place === "tab"
      ? t.panel.tabFailed
      : failed === "delete"
        ? t.panel.deleteFailed
        : reading
          ? t.panel.editFailed
          : t.panel.addFailed);
  const category = reading && categoryOf(type, reading);

  if (isInterrupted) {
    if (hasNothingToLose || !noticePlace) return null;
    const text =
      busy === "deleting" || failed === "delete"
        ? t.panel.interruptedDelete
        : reading
          ? t.panel.interruptedEdit
          : t.panel.interruptedAdd;
    return createPortal(<InterruptedNotice text={text} onDiscard={onClose} />, noticePlace);
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          ref={content}
          {...(!reading && { "aria-describedby": undefined })}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // Editing may be about the time, the notes or deleting, so no keyboard yet.
            const start = reading ? content.current : controls.current[fields[0]];
            start?.focus();
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl border-t bg-card px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 outline-none animate-in slide-in-from-bottom motion-reduce:animate-none sm:border-x"
          style={
            visibleArea && {
              bottom: visibleArea.covered,
              maxHeight: Math.round(visibleArea.height * 0.96),
            }
          }
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-xl font-bold">
              {reading ? t.panel.edit : t.panel.add}
            </Dialog.Title>
            <button
              type="button"
              aria-label={t.panel.close}
              aria-disabled={busy !== undefined}
              onClick={close}
              className="-mr-3 flex size-11 items-center justify-center rounded-full hover:bg-secondary aria-disabled:opacity-50"
            >
              <X size={20} aria-hidden />
            </button>
          </div>
          {reading && (
            <Dialog.Description className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
              <span>{formatMoment(Date.parse(reading.recorded_at), today, locale)}</span>{" "}
              <span>
                {valueText(type, reading, unit)} {typeUnit(type, unit)}
              </span>{" "}
              {category && <CategoryLabel category={category} />}
            </Dialog.Description>
          )}

          {/* The app's own messages, in the chosen language, instead of the browser's. */}
          <form noValidate onSubmit={save} className="mt-3 space-y-4">
            {!reading && destination.types.length > 1 && (
              <ChoiceGroup
                className="flex"
                label={t.panel.type}
                options={destination.types.map((value) => ({ value, label: typeNames[value] }))}
                value={type}
                onChange={(next) => !busy && setType(next)}
              />
            )}
            {/* Below each other where large text leaves too little room. */}
            <div className="flex flex-wrap gap-3">
              {valueFields[type].map((field) => (
                <LabelledField
                  key={field}
                  {...labelled(field, valueLabels[field])}
                  className="min-w-[min(7.5rem,100%)] flex-1"
                >
                  <input
                    {...attributes(field)}
                    type="text"
                    inputMode={valueLimits(field).decimals === 0 ? "numeric" : "decimal"}
                    autoComplete="off"
                    value={draft.values[field] ?? ""}
                    onChange={(event) =>
                      change(field, {
                        ...draft,
                        values: { ...draft.values, [field]: event.target.value },
                      })
                    }
                    className={cn(control, "h-14 text-2xl font-bold tabular-nums")}
                  />
                </LabelledField>
              ))}
            </div>
            <LabelledField {...labelled("recorded_at", t.panel.when)}>
              <input
                {...attributes("recorded_at")}
                type="datetime-local"
                max={now}
                value={time}
                onFocus={() => setIsChoosingTime(true)}
                onBlur={() => setIsChoosingTime(false)}
                onChange={(event) => change("recorded_at", { ...draft, time: event.target.value })}
                className={cn(control, "h-12 appearance-none text-left text-[min(1rem,5.5vw)]")}
              />
            </LabelledField>
            <LabelledField {...labelled("notes", t.panel.notes)}>
              <textarea
                {...attributes("notes")}
                rows={2}
                maxLength={NOTES_MAX_LENGTH}
                value={draft.notes}
                onChange={(event) => change("notes", { ...draft, notes: event.target.value })}
                className={cn(control, "max-h-40 min-h-16 resize-none py-2 text-base [field-sizing:content]")}
              />
            </LabelledField>

            {failure && (
              <p ref={failureMessage} role="alert" className="scroll-mb-5 text-destructive">
                {failure}
              </p>
            )}
            {/* Not `disabled`, which would take the focus away. */}
            <Button
              type="submit"
              aria-disabled={busy !== undefined}
              className="min-h-14 w-full rounded-xl border border-transparent text-lg font-bold aria-disabled:opacity-80"
            >
              {busy === "saving"
                ? t.panel.saving
                : reading
                  ? t.panel.saveChanges
                  : t.panel.save}
            </Button>
            {reading && (
              <Button
                type="button"
                variant="ghost"
                aria-disabled={busy !== undefined}
                onClick={() => !busy && setQuestion("delete")}
                className="min-h-11 w-full text-base text-destructive hover:bg-background hover:text-destructive aria-disabled:opacity-80"
              >
                <Trash2 aria-hidden />
                {busy === "deleting" ? t.panel.deleting : t.panel.delete}
              </Button>
            )}
          </form>
          <p role="status" className="sr-only">
            {busy === "saving" ? t.panel.saving : busy === "deleting" ? t.panel.deleting : ""}
          </p>

          <ConfirmDialog
            open={question === "delete"}
            onOpenChange={(open) => !open && setQuestion(undefined)}
            onConfirm={remove}
            title={t.panel.deleteQuestion}
            description={t.panel.deleteExplanation}
            cancelLabel={t.panel.cancel}
            confirmLabel={t.panel.confirmDelete}
          />
          <ConfirmDialog
            open={question === "discard"}
            onOpenChange={(open) => !open && setQuestion(undefined)}
            onConfirm={onClose}
            title={t.panel.discardQuestion}
            description={
              // Only after a failed save, because then nobody knows.
              failed !== "save" || destination.place === "tab"
                ? t.panel.discardExplanation
                : reading
                  ? t.panel.discardUncertainEdit
                  : t.panel.discardUncertain
            }
            cancelLabel={t.panel.keepEditing}
            confirmLabel={t.panel.discard}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
