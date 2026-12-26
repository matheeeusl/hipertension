import { configureStore } from "@reduxjs/toolkit";
import { accountReadingsApi } from "@/api/accountReadings";

export const store = configureStore({
  reducer: { [accountReadingsApi.reducerPath]: accountReadingsApi.reducer },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(accountReadingsApi.middleware),
});
