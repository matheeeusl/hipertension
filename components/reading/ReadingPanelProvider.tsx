"use client";

import {
  createContext,
  useCallback,
  useContext,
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
}

const ReadingPanelContext = createContext<ReadingPanelContextType>({
  add: undefined,
  open: () => {},
  addButton: { current: null },
});

export const useReadingPanel = () => useContext(ReadingPanelContext);

const typePages: Record<string, MeasurementType | undefined> = {
  "/pressure": "bloodPressure",
  "/weight": "weight",
  "/temperature": "temperature",
};

const LAST_TYPE_KEY = "lastMeasurementType";

const rememberedType = (): MeasurementType => {
  try {
    const stored = localStorage.getItem(LAST_TYPE_KEY);
    return stored === "weight" || stored === "temperature" ? stored : "bloodPressure";
  } catch {
    return "bloodPressure";
  }
};

interface Opened {
  /** Whose panel it is. It never carries over to another person. */
  owner: string;
  type: MeasurementType;
  reading?: Reading;
  returnTo?: () => HTMLElement | null | undefined;
}

/** Makes the panel for adding and editing available to every screen. */
export const ReadingPanelProvider = ({ children }: { children: ReactNode }) => {
  const { user, status } = useAuth();
  const account = useAccountDestination();
  const viewed = typePages[usePagePath()];
  const [lastType = "bloodPressure", setLastType] = useRememberedChoice(
    LAST_TYPE_KEY,
    rememberedType,
  );
  const [opened, setOpened] = useState<Opened>();
  const addButton = useRef<HTMLButtonElement>(null);

  const destination =
    status === "signedIn" ? account : status === "signedOut" ? guestDestination : undefined;
  const owner = user?.id ?? "guest";

  const context = useMemo(() => {
    return {
      add:
        destination &&
        ((wanted = viewed ?? lastType, returnTo?: () => HTMLElement | null) =>
          setOpened({
            owner,
            type: destination.types.includes(wanted) ? wanted : destination.types[0],
            returnTo,
          })),
      open: (
        type: MeasurementType,
        reading: Reading,
        returnTo?: () => HTMLElement | null | undefined,
      ) => setOpened({ owner, type, reading, returnTo }),
      addButton,
    };
  }, [destination, owner, viewed, lastType]);

  const close = useCallback(() => setOpened(undefined), []);

  return (
    <ReadingPanelContext.Provider value={context}>
      {children}
      {destination && opened?.owner === owner && (
        <ReadingPanel
          destination={destination}
          type={opened.type}
          reading={opened.reading}
          onAdded={setLastType}
          onClose={close}
          returnTo={() => opened.returnTo?.() ?? addButton.current}
        />
      )}
    </ReadingPanelContext.Provider>
  );
};
