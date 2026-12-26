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
 * come back empty.
 */
const renewSession = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  for (;;) {
    const attempt = new AbortController();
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
      const response = await fetch(input, { ...init, signal: attempt.signal });
      if (!isServerTrouble(response.status)) {
        // Read here, so that an answer that stops halfway counts as a failure too.
        return new Response(await response.text(), {
          status: response.status,
          headers: response.headers,
        });
      }
    } catch {
      // No answer: try again below.
    } finally {
      clearTimeout(limit);
    }
    if (pressed) continue;
    troubleListeners.forEach((listener) => listener());
    await Promise.race([
      tryAgain,
      new Promise((resolve) => setTimeout(resolve, RENEWAL_PAUSE)),
    ]);
  }
};

/** The `fetch` of the Supabase client. */
export const connectionFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.includes("grant_type=refresh_token")) return renewSession(input, init);

  // Changes to readings have their own limit, in api/accountReadings.ts, because
  // giving up on one needs care: it may be saved all the same.
  const canGiveUp = url.includes("/auth/v1/") || (init?.method ?? "GET") === "GET";
  return fetch(input, canGiveUp ? { ...init, signal: timeLimit(REQUEST_LIMIT) } : init);
};
