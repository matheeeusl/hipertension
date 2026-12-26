import { AuthApiError } from "@supabase/supabase-js";
import type { BloodPressure } from "@/interfaces/BloodPressure";
import type { Temperature } from "@/interfaces/Temperature";
import type { Weight } from "@/interfaces/Weight";

/**
 * In-memory stand-in for the browser Supabase client. It supports only the
 * calls the app makes; extend it when the app starts using another one.
 */

interface Tables {
  blood_pressure_readings: BloodPressure;
  weight_readings: Weight;
  temperature_readings: Temperature;
}

export type TableName = keyof Tables;
type Operation = "select" | "insert" | "update" | "delete";
type Row = { id: string; user_id: string } & Record<string, unknown>;
type Result = {
  data: unknown;
  error: { message: string; code?: string } | null;
  count?: number | null;
};

/** The most rows Supabase gives in one answer. It leaves out the rest without an error. */
const MAX_ROWS = 1000;

interface User {
  id: string;
  email: string;
}
/** The token is the person's id, as it is what tells the database who asks. */
type Session = { user: User; access_token: string } | null;
type AuthListener = (event: string, session: Session) => void;

let tables: Record<TableName, Row[]>;
let accounts: { user: User; password: string }[];
let session: Session;
let failures: Set<string>;
/** What goes wrong with the next calls of each kind, in order. */
let mishaps: { call: string; kind: "works" | "fails" | "loses its response" }[];
/** Calls that wait before they are answered, by kind: "table:operation" or "sign in". */
let held: Map<string, Promise<void>>;
const listeners = new Set<AuthListener>();

const reset = () => {
  tables = { blood_pressure_readings: [], weight_readings: [], temperature_readings: [] };
  accounts = [];
  session = null;
  failures = new Set();
  mishaps = [];
  held = new Map();
  listeners.clear();
};
reset();

const sessionOf = ({ id, email }: User) => ({ user: { id, email }, access_token: id });

const setSession = (event: string, next: Session) => {
  session = next;
  listeners.forEach((listener) => listener(event, next));
};

/** The number columns in supabase/migrations: digits in total and after the decimal point. */
const numberColumns: Record<string, { digits: number; decimals: number }> = {
  systolic_pressure: { digits: 10, decimals: 0 },
  diastolic_pressure: { digits: 10, decimals: 0 },
  weight: { digits: 5, decimals: 2 },
  temperature: { digits: 4, decimals: 2 },
};

/** An error as Postgres reports it, with its error code. */
class DatabaseError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Refuses ids that aren't uuids or are taken, even by a row the person can't see. */
const checkNewIds = (table: TableName, rows: Row[]) => {
  const taken = new Set(tables[table].map((row) => row.id));
  for (const { id } of rows) {
    if (!uuid.test(id)) {
      throw new DatabaseError("22P02", `invalid input syntax for type uuid: "${id}"`);
    }
    if (taken.has(id)) {
      const constraint = `${table}_pkey`;
      throw new DatabaseError(
        "23505",
        `duplicate key value violates unique constraint "${constraint}"`,
      );
    }
    taken.add(id);
  }
};

/** What the database would keep of these values. Throws when it would refuse them. */
const asStored = (values: Record<string, unknown>): Record<string, unknown> => {
  // Sent as JSON, which leaves out undefined values.
  const sent: Record<string, unknown> = JSON.parse(JSON.stringify(values));
  for (const [column, { digits, decimals }] of Object.entries(numberColumns)) {
    if (!(column in sent)) continue;
    const value = sent[column];
    if (typeof value !== "number") throw new Error(`null value in column "${column}"`);
    if (decimals === 0 && !Number.isInteger(value)) {
      throw new Error(`invalid input syntax for type integer: "${value}"`);
    }
    const rounded = Number(`${Math.round(Number(`${value}e${decimals}`))}e-${decimals}`);
    if (Math.abs(rounded) >= 10 ** (digits - decimals)) throw new Error("numeric field overflow");
    sent[column] = rounded;
  }
  return sent;
};

const createRow = (values: Record<string, unknown>): Row => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    user_id: "",
    notes: null,
    recorded_at: now,
    created_at: now,
    updated_at: now,
    ...asStored(values),
  };
};

class Query implements PromiseLike<Result> {
  private operation: Operation = "select";
  private values: Record<string, unknown>[] = [];
  private filters: [column: string, value: unknown][] = [];
  private sorts: { column: string; ascending: boolean }[] = [];
  private from = 0;
  private limit = MAX_ROWS;
  private counts = false;
  private returnsRows = false;
  private expectsOne = false;
  private signal?: AbortSignal;
  private token?: string;

  constructor(private table: TableName) {}

  select(columns = "*", { count }: { count?: "exact" } = {}) {
    if (columns !== "*") throw new Error(`fakeSupabase: select("${columns}") is not supported`);
    this.returnsRows = true;
    this.counts = count === "exact";
    return this;
  }

  insert(rows: Record<string, unknown>[]) {
    this.operation = "insert";
    this.values = rows;
    return this;
  }

  update(changes: Record<string, unknown>) {
    this.operation = "update";
    this.values = [changes];
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }

  order(column: string, { ascending = true }: { ascending?: boolean } = {}) {
    this.sorts.push({ column, ascending });
    return this;
  }

  abortSignal(signal: AbortSignal) {
    this.signal = signal;
    return this;
  }

  setHeader(name: string, value: string) {
    if (name !== "Authorization") throw new Error(`fakeSupabase: header ${name} is not supported`);
    this.token = value.replace("Bearer ", "");
    return this;
  }

  /** Both ends are included. */
  range(from: number, to: number) {
    this.from = from;
    this.limit = Math.min(to - from + 1, MAX_ROWS);
    return this;
  }

  single() {
    this.expectsOne = true;
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((result: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ) {
    return Promise.resolve(held.get(`${this.table}:${this.operation}`))
      .then(() => this.run())
      .then(onFulfilled, onRejected);
  }

  private run(): Result {
    if (this.signal?.aborted) {
      return { data: null, error: { message: "AbortError: signal is aborted", code: "" } };
    }
    const call = `${this.table}:${this.operation}`;
    const next = mishaps.findIndex((mishap) => mishap.call === call);
    const mishap = next === -1 ? undefined : mishaps.splice(next, 1)[0].kind;
    if (failures.has(call) || mishap === "fails") {
      return { data: null, error: { message: `Could not ${this.operation} readings` } };
    }
    const result = this.answer();
    return mishap === "loses its response"
      ? { data: null, error: { message: "TypeError: Failed to fetch", code: "" } }
      : result;
  }

  private answer(): Result {

    const userId = this.token ?? session?.user.id;
    if (this.operation === "insert" && this.values.some((row) => row.user_id !== userId)) {
      return { data: null, error: { message: "new row violates row-level security policy" } };
    }

    let rows: Row[];
    try {
      rows = this.apply(userId);
    } catch (error) {
      const { message, code } = error as DatabaseError;
      return { data: null, error: { message, code } };
    }
    if (!this.returnsRows) return { data: null, error: null };
    if (!this.expectsOne) {
      const page = rows.slice(this.from, this.from + this.limit);
      return { data: structuredClone(page), error: null, count: this.counts ? rows.length : null };
    }
    if (rows.length !== 1) {
      return { data: null, error: { message: `Expected one row, found ${rows.length}` } };
    }
    return { data: structuredClone(rows[0]), error: null };
  }

  private apply(userId: string | undefined): Row[] {
    if (this.operation === "insert") {
      const added = this.values.map(createRow);
      checkNewIds(this.table, added);
      tables[this.table].push(...added);
      return added;
    }

    // Like the real access rules, people only ever reach their own readings.
    const matches = tables[this.table].filter(
      (row) =>
        row.user_id === userId && this.filters.every(([column, value]) => row[column] === value),
    );

    if (this.operation === "update") {
      const changes = asStored(this.values[0]);
      matches.forEach((row) => Object.assign(row, changes));
    }
    if (this.operation === "delete") {
      tables[this.table] = tables[this.table].filter((row) => !matches.includes(row));
    }
    if (this.sorts.length > 0) {
      matches.sort((a, b) => {
        for (const { column, ascending } of this.sorts) {
          const order = String(a[column]).localeCompare(String(b[column]));
          if (order !== 0) return ascending ? order : -order;
        }
        return 0;
      });
    }
    return matches;
  }
}

/** What the app imports in place of the real client. */
export const client = {
  from: (table: TableName) => new Query(table),
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: (listener: AuthListener) => {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      await held.get("sign in");
      const account = accounts.find((a) => a.user.email === email && a.password === password);
      if (!account) {
        const error = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");
        return { data: { user: null }, error };
      }
      setSession("SIGNED_IN", sessionOf(account.user));
      return { data: { user: account.user }, error: null };
    },
    /** Like the real project, which asks for the email to be confirmed before signing in. */
    signUp: async ({ email, password }: { email: string; password: string }) => {
      const user = { id: crypto.randomUUID(), email };
      accounts.push({ user, password });
      return { data: { user, session: null }, error: null };
    },
    signOut: async () => {
      setSession("SIGNED_OUT", null);
      return { error: null };
    },
  },
};

const holdCall = (call: string) => {
  let answer = () => {};
  held.set(call, new Promise((resolve) => (answer = resolve)));
  return () => {
    held.delete(call);
    answer();
  };
};

/** What tests use to prepare and inspect the stand-in. */
export const fakeSupabase = {
  reset,

  addAccount(email = "person@example.com", password = "secret123") {
    const user = { id: crypto.randomUUID(), email };
    accounts.push({ user, password });
    return { ...user, password };
  },

  /** Start the test already signed in, as a returning person would be. */
  signedIn() {
    const account = fakeSupabase.addAccount();
    session = sessionOf(account);
    return account;
  },

  addReadings<T extends TableName>(table: T, userId: string, readings: Partial<Tables[T]>[]) {
    tables[table].push(...readings.map((reading) => createRow({ ...reading, user_id: userId })));
  },

  /** Change all of a person's readings in a table, as they would on another device. */
  edit(table: TableName, userId: string, changes: Record<string, unknown>) {
    tables[table]
      .filter((row) => row.user_id === userId)
      .forEach((row) => Object.assign(row, asStored(changes)));
  },

  readings<T extends TableName>(table: T) {
    return structuredClone(tables[table]) as unknown as Tables[T][];
  },

  /** Make every call of this kind return an error until the test ends. */
  fail(table: TableName, operation: Operation) {
    failures.add(`${table}:${operation}`);
  },

  /**
   * Make only the next call of this kind return an error. Repeat it for more calls.
   * `after` lets that many calls work first.
   */
  failNext(table: TableName, operation: Operation, { after = 0 } = {}) {
    for (let i = 0; i < after; i++) mishaps.push({ call: `${table}:${operation}`, kind: "works" });
    mishaps.push({ call: `${table}:${operation}`, kind: "fails" });
  },

  /** Make the next call of this kind work, but look to the app like the connection dropped. */
  loseNextResponse(table: TableName, operation: Operation) {
    mishaps.push({ call: `${table}:${operation}`, kind: "loses its response" });
  },

  /** Leave calls of this kind unanswered, as on a slow connection, until the returned function is called. */
  hold(table: TableName, operation: Operation) {
    return holdCall(`${table}:${operation}`);
  },

  /** Leave signing in unanswered until the returned function is called. */
  holdSignIn() {
    return holdCall("sign in");
  },

  /** End the session from outside the screen, or before it opens. */
  signOut() {
    setSession("SIGNED_OUT", null);
  },

  /** Change the session from outside the screen, as another tab or an emailed link would. */
  switchTo(account: User) {
    setSession("SIGNED_IN", sessionOf(account));
  },
};
