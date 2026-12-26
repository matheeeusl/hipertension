/**
 * How the Supabase client uses the network. By itself it waits without limit for
 * an answer, waits longer and longer between attempts to renew a session, and
 * treats some server problems as signing out. None of that suits a person on a
 * bad connection who presses "Try again".
 */

/** How long to wait for an answer when checking who is signed in, in milliseconds. */
export const SIGN_IN_CHECK_LIMIT = 8_000;
const REQUEST_LIMIT = 15_000;
const RENEWAL_PAUSE = 5_000;
/** How long signing out waits for the server before it goes on without it, in milliseconds. */
const SIGN_OUT_LIMIT = 8_000;
/** Then it only has to clear this device, unless another tab is stuck. */
const CLEARING_LIMIT = 2_000;

const troubleListeners = new Set<() => void>();

/** Calls back each time renewing the session fails because of the connection or the server. */
export const onConnectionTrouble = (listener: () => void) => {
  troubleListeners.add(listener);
  return () => {
    troubleListeners.delete(listener);
  };
};

let renewNow = () => {};

/** If a session is being renewed, drops the attempt or pause under way and tries at once. */
export const retryConnection = () => renewNow();

/** Set while the person is signing out. Aborted once the server had its chance to answer. */
let signingOut: AbortController | undefined;
let stopRenewing = () => {};

/** Tells the app's other tabs to stop renewing. Only one tab at a time can use the session. */
const RENEWAL_CHANNEL = "stop-renewing";

/**
 * Runs the client's own signing out, but doesn't let a bad connection prevent it:
 * after a while the client is told that the session is over, so that it removes it
 * from this device. Rejects if even that takes too long. It may then still happen.
 */
export const signOutWithinLimit = async (signOut: () => Promise<void>): Promise<void> => {
  const current = new AbortController();
  signingOut = current;
  const serverLimit = setTimeout(() => {
    current.abort();
    stopRenewing();
    const otherTabs = new BroadcastChannel(RENEWAL_CHANNEL);
    otherTabs.postMessage(null);
    otherTabs.close();
  }, SIGN_OUT_LIMIT);

  const finished = signOut().finally(() => {
    clearTimeout(serverLimit);
    if (signingOut === current) signingOut = undefined;
  });
  let limit: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_resolve, reject) => {
    limit = setTimeout(
      () => reject(new Error("Signing out took too long")),
      SIGN_OUT_LIMIT + CLEARING_LIMIT,
    );
  });
  try {
    await Promise.race([finished, tooLong]);
  } finally {
    clearTimeout(limit);
  }
};

/**
 * Tells the server to end the session. The client keeps the person signed in if that
 * fails, which on a shared device is worse than a session that nobody has the key of.
 */
const endSession = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  try {
    const signal = signingOut?.signal ?? timeLimit(REQUEST_LIMIT);
    const response = await fetch(input, { ...init, signal });
    if (response.ok) return response;
    console.error("The server didn't end the session:", response.status);
  } catch (error) {
    console.error("Could not tell the server to end the session:", error);
  }
  return new Response(null, { status: 204 });
};

/** What the server says when a session can't be renewed any more. The client then forgets it. */
const sessionIsOver = () =>
  new Response(JSON.stringify({ error_code: "refresh_token_not_found", msg: "Signed out" }), {
    status: 400,
    headers: { "content-type": "application/json" },
  });

const timeLimit = (milliseconds: number) => {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), milliseconds);
  return controller.signal;
};

/** Says nothing about whether the session is still good, unlike other refusals. */
const isServerTrouble = (status: number) => status >= 500 || status === 429 || status === 408;

/**
 * Repeats renewing the session until the server gives a real answer. The client
 * lets nothing else through meanwhile, so requests can't go out as a guest's and
 * come back empty. Signing out ends it: an answer that comes later isn't used.
 */
const renewSession = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  let attempt = new AbortController();
  let isStopped = signingOut?.signal.aborted ?? false;
  let stop = () => {};
  const stopped = new Promise<void>((resolve) => {
    stop = () => {
      isStopped = true;
      attempt.abort();
      resolve();
    };
  });
  stopRenewing = stop;
  const otherTabs = new BroadcastChannel(RENEWAL_CHANNEL);
  otherTabs.onmessage = stop;

  try {
    while (!isStopped) {
      attempt = new AbortController();
      const { signal } = attempt;
      let pressed = false;
      const tryAgain = new Promise<void>((resolve) => {
        renewNow = () => {
          pressed = true;
          attempt.abort();
          resolve();
        };
      });
      const limit = setTimeout(() => attempt.abort(), SIGN_IN_CHECK_LIMIT);
      try {
        const answer = fetch(input, { ...init, signal }).then(async (response) =>
          // Read here, so that an answer that stops halfway counts as a failure too.
          isServerTrouble(response.status)
            ? undefined
            : new Response(await response.text(), {
                status: response.status,
                headers: response.headers,
              }),
        );
        const response = await Promise.race([answer, stopped]);
        if (response && !isStopped) return response;
      } catch {
        // No answer: try again below.
      } finally {
        clearTimeout(limit);
      }
      if (pressed || isStopped) continue;
      troubleListeners.forEach((listener) => listener());
      await Promise.race([
        tryAgain,
        stopped,
        new Promise((resolve) => setTimeout(resolve, RENEWAL_PAUSE)),
      ]);
    }
    return sessionIsOver();
  } finally {
    otherTabs.close();
  }
};

/** The `fetch` of the Supabase client. */
export const connectionFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.includes("grant_type=refresh_token")) return renewSession(input, init);
  if (url.includes("/auth/v1/logout")) return endSession(input, init);

  // Changes to readings have their own limit, in api/accountReadings.ts, because
  // giving up on one needs care: it may be saved all the same.
  const canGiveUp = url.includes("/auth/v1/") || (init?.method ?? "GET") === "GET";
  return fetch(input, canGiveUp ? { ...init, signal: timeLimit(REQUEST_LIMIT) } : init);
};
