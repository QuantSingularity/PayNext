import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

// Screens reached from the profile and from payments. Signed-in users only.
export default function AccountLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect href="/auth/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
