import { client } from "./fakeSupabase";

/** The Supabase client the app uses: the in-memory stand-in, unless a test sets another. */
export const supabaseClient: { current: unknown } = { current: client };

export const resetSupabaseClient = () => {
  supabaseClient.current = client;
};
