import { configureStore } from "@reduxjs/toolkit";
import authSlice from "@/shared/auth/store/authSlice";
import notificationSlice from "@/shared/notification/store/notificationSlice";

export const store = configureStore({
  reducer: {
    auth: authSlice,
    notification: notificationSlice,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
