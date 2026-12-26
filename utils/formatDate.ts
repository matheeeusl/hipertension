import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { translations, type Locale } from "@/locales";
import { daysBetween } from "./readingHistory";

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A day as "24 December", with the weekday if asked and the year unless it is this one. */
const formatDay = (at: Date, today: number, locale: Locale, weekday: boolean): string => {
  const sameYear = at.getFullYear() === new Date(today).getFullYear();
  const pt = locale === "pt-BR";
  const pattern = [weekday && "EEEE, ", pt ? "d 'de' MMMM" : "d MMMM", !sameYear && (pt ? " 'de' yyyy" : " yyyy")]
    .filter(Boolean)
    .join("");
  return capitalized(format(at, pattern, pt ? { locale: ptBR } : undefined));
};

/** Where a day is seen from today, for a heading: "Today", "Yesterday" or "Sunday, 15 March". */
export const formatDayHeading = (at: string, today: number, locale: Locale): string => {
  const { days } = translations[locale];
  const age = daysBetween(at, today);
  if (age === 0) return days.today;
  if (age === 1) return days.yesterday;
  return formatDay(new Date(at), today, locale, true);
};

/** How old a reading is, by calendar day: "Today", "3 days ago", and after a week "24 December". */
export const formatAge = (at: string, today: number, locale: Locale): string => {
  const { days } = translations[locale];
  const age = daysBetween(at, today);
  return age >= 2 && age < 7
    ? days.daysAgo(age)
    : age === 0 || age === 1
      ? formatDayHeading(at, today, locale)
      : formatDay(new Date(at), today, locale, false);
};

export const formatTime = (at: string): string => format(new Date(at), "HH:mm");

/** Exactly when: "15 March, 07:30", with the year unless it is this one. */
export const formatMoment = (at: number, today: number, locale: Locale): string =>
  `${formatDay(new Date(at), today, locale, false)}, ${format(at, "HH:mm")}`;

/** A time as a `datetime-local` field holds it: local, and without seconds. */
export const toTimeField = (at: Date): string => format(at, "yyyy-MM-dd'T'HH:mm");

/** The time in such a field, or undefined if it is empty or half typed, such as the year 0026. */
export const fromTimeField = (text: string): Date | undefined => {
  const at = new Date(text);
  return at.getFullYear() >= 1900 ? at : undefined;
};
