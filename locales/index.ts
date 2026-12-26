import { en, type Translations } from "./en";
import { ptBR } from "./pt-BR";

export type Locale = "en" | "pt-BR";

export const translations: Record<Locale, Translations> = { en, "pt-BR": ptBR };
