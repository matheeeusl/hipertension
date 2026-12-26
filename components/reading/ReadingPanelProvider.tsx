"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useAccountDestination } from "@/api/accountReadings";
import { useAuth } from "@/hooks/useAuth";
import { guestDestination } from "@/hooks/useGuestReadings";
import { usePagePath } from "@/hooks/usePagePath";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import type { Reading } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";
import { newId } from "@/utils/newId";
import { typeOfPage } from "@/utils/typePages";
import { ReadingPanel } from "./ReadingPanel";

interface ReadingPanelContextType {
  /**
   * Opens the panel to add a reading, of the type on screen or used last unless told
   * otherwise. Undefined until it is known where to save it. `returnTo` as in `open`.
   */
  add: ((type?: MeasurementType, returnTo?: () => HTMLElement | null) => void) | undefined;
  /**
   * Opens the panel to edit or delete a reading. Afterwards the keyboard goes back
   * to where it was. If that is gone, `returnTo` says where to go.
   */
  open: (
    type: MeasurementType,
    reading: Reading,
    returnTo?: () => HTMLElement | null | undefined,
  ) => void;
  /** The button that is on every screen, where the keyboard goes if nothing else is left. */
  addButton: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  /** Takes the element where the panel says that signing out interrupted it. */
  setNoticePlace: (element: HTMLElement | null) => void;
}

const ReadingPanelContext = createContext<ReadingPanelContextType>({
  add: undefined,
  open: () => {},
  addButton: { current: null },
  isOpen: false,
  setNoticePlace: () => {},
});

export const useReadingPanel = () => useContext(ReadingPanelContext);

const LAST_TYPE_KEY = "lastMeasurementType";

const rememberedType = (): MeasurementType => {
  try {
    const stored = localStorage.getItem(LAST_TYPE_KEY);
    return stored === "weight" || stored === "temperature" ? stored : "bloodPressure";
  } catch {
    return "bloodPressure";
  }
};

const GUEST = "guest";

interface Opened {
  key: string;
  /** Whose panel it is. It never carries over to another person. */
  owner: string;
  type: MeasurementType;
  reading?: Reading;
  returnTo?: () => HTMLElement | null | undefined;
}

/** Makes the panel for adding and editing available to every screen. */
export const ReadingPanelProvider = ({ children }: { children: ReactNode }) => {
  const { user, status, wasCutOff } = useAuth();
  const account = useAccountDestination();
  const viewed = typeOfPage(usePagePath());
  const [lastType = "bloodPressure", setLastType] = useRememberedChoice(
    LAST_TYPE_KEY,
    rememberedType,
  );
  const [panels, setPanels] = useState<Opened[]>([]);
  const [noticePlace, setNoticePlace] = useState<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const destination =
    status === "signedIn" ? account : status === "signedOut" ? guestDestination : undefined;
  const owner = user?.id ?? GUEST;

  /**
   * A panel whose person was signed out by the server stays, out of sight, until the
   * same person is back. It then still knows what was typed and what it tried to save.
   */
  const keepsOthers = status === "signedOut" && wasCutOff;
  const kept = useMemo(
    () => panels.filter((panel) => panel.owner === owner || (keepsOthers && panel.owner !== GUEST)),
    [panels, owner, keepsOthers],
  );
  useEffect(() => {
    // Forgotten for good, not only while someone else is here.
    if (kept.length < panels.length) setPanels(kept);
  }, [kept, panels]);
  const isOpen = destination !== undefined && kept.some((panel) => panel.owner === owner);

  const context = useMemo(() => {
    const show = (panel: Omit<Opened, "key" | "owner">) =>
      setPanels((others) => [
        ...others.filter((other) => other.owner !== owner),
        { ...panel, key: newId(), owner },
      ]);
    return {
      add:
        destination &&
        ((wanted = viewed ?? lastType, returnTo?: () => HTMLElement | null) =>
          show({
            type: destination.types.includes(wanted) ? wanted : destination.types[0],
            returnTo,
          })),
      open: (
        type: MeasurementType,
        reading: Reading,
        returnTo?: () => HTMLElement | null | undefined,
      ) => show({ type, reading, returnTo }),
      addButton,
      isOpen,
      setNoticePlace,
    };
  }, [destination, owner, viewed, lastType, isOpen]);

  const close = useCallback(
    (key: string) => setPanels((all) => all.filter((panel) => panel.key !== key)),
    [],
  );

  return (
    <ReadingPanelContext.Provider value={context}>
      {children}
      {destination &&
        kept.map(({ key, owner: panelOwner, type, reading, returnTo }) => (
          <ReadingPanel
            key={key}
            destination={panelOwner === GUEST ? guestDestination : account}
            type={type}
            reading={reading}
            isInterrupted={panelOwner !== owner}
            noticePlace={noticePlace}
            onAdded={setLastType}
            onClose={() => close(key)}
            returnTo={() => returnTo?.() ?? addButton.current}
          />
        ))}
    </ReadingPanelContext.Provider>
  );
};
