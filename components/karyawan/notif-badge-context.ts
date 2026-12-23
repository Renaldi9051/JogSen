"use client";
import { createContext, useContext } from "react";

// Context terpisah agar NavLinks bisa membaca jumlah notif belum dibaca tanpa circular import
// dan aman dipakai di sidebar boss (default 0).
export const UnreadNotifContext = createContext<number>(0);

export function useUnreadNotifCount() {
  return useContext(UnreadNotifContext);
}
