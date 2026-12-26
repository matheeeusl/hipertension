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
type Result = { data: unknown; error: { message: string } | null };

interface User {
  id: string;
  email: string;
}
type Session = { user: User } | null;
type AuthListener = (event: string, session: Session) => void;

let tables: Record<TableName, Row[]>;
let accounts: { user: User; password: string }[];
let session: Session;
let failures: Set<string>;
const listeners = new Set<AuthListener>();

const reset = () => {
  tables = { blood_pressure_readings: [], weight_readings: [], temperature_readings: [] };
  accounts = [];
  session = null;
  failures = new Set();
  listeners.clear();
};
reset();

const setSession = (event: string, next: Session) => {
  session = next;
  listeners.forEach((listener) => listener(event, next));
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
    ...values,
  };
};

class Query implements PromiseLike<Result> {
  private operation: Operation = "select";
  private values: Record<string, unknown>[] = [];
  private filters: [column: string, value: unknown][] = [];
  private sort?: { column: string; ascending: boolean };
  private returnsRows = false;
  private expectsOne = false;

  constructor(private table: TableName) {}

  select(columns = "*") {
    if (columns !== "*") throw new Error(`fakeSupabase: select("${columns}") is not supported`);
    this.returnsRows = true;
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
    this.sort = { column, ascending };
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
    return Promise.resolve()
      .then(() => this.run())
      .then(onFulfilled, onRejected);
  }

  private run(): Result {
    if (failures.has(`${this.table}:${this.operation}`)) {
      return { data: null, error: { message: `Could not ${this.operation} readings` } };
    }

    const userId = session?.user.id;
    if (this.operation === "insert" && this.values.some((row) => row.user_id !== userId)) {
      return { data: null, error: { message: "new row violates row-level security policy" } };
    }

    const rows = this.apply(userId);
    if (!this.returnsRows) return { data: null, error: null };
    if (!this.expectsOne) return { data: structuredClone(rows), error: null };
    if (rows.length !== 1) {
      return { data: null, error: { message: `Expected one row, found ${rows.length}` } };
    }
    return { data: structuredClone(rows[0]), error: null };
  }

  private apply(userId: string | undefined): Row[] {
    if (this.operation === "insert") {
      const added = this.values.map(createRow);
      tables[this.table].push(...added);
      return added;
    }

    // Like the real access rules, people only ever reach their own readings.
    const matches = tables[this.table].filter(
      (row) =>
        row.user_id === userId && this.filters.every(([column, value]) => row[column] === value),
    );

    if (this.operation === "update") {
      matches.forEach((row) => Object.assign(row, this.values[0]));
    }
    if (this.operation === "delete") {
      tables[this.table] = tables[this.table].filter((row) => !matches.includes(row));
    }
    if (this.sort) {
      const { column, ascending } = this.sort;
      matches.sort((a, b) => {
        const order = String(a[column]).localeCompare(String(b[column]));
        return ascending ? order : -order;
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
      const account = accounts.find((a) => a.user.email === email && a.password === password);
      if (!account) {
        return { data: { user: null }, error: new Error("Invalid login credentials") };
      }
      setSession("SIGNED_IN", { user: account.user });
      return { data: { user: account.user }, error: null };
    },
    signOut: async () => {
      setSession("SIGNED_OUT", null);
      return { error: null };
    },
  },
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
    session = { user: { id: account.id, email: account.email } };
    return account;
  },

  addReadings<T extends TableName>(table: T, userId: string, readings: Partial<Tables[T]>[]) {
    tables[table].push(...readings.map((reading) => createRow({ ...reading, user_id: userId })));
  },

  readings<T extends TableName>(table: T) {
    return structuredClone(tables[table]) as unknown as Tables[T][];
  },

  /** Make every call of this kind return an error until the test ends. */
  fail(table: TableName, operation: Operation) {
    failures.add(`${table}:${operation}`);
  },
};
