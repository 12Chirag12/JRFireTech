"use client";

import { createContext, useContext } from "react";
import type { UserProfile } from "@/lib/types";

interface ProfileContextValue {
  profile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: null,
  isAdmin: false,
  loading: true,
  refreshProfile: async () => {},
});

export function ProfileProvider({
  value,
  children,
}: {
  value: ProfileContextValue;
  children: React.ReactNode;
}) {
  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfile() {
  return useContext(ProfileContext);
}
