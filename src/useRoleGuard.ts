import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

export function useRoleGuard(allowedRole: string, fallback: string) {
  const router = useRouter();
  const [roleOk, setRoleOk] = useState<boolean>(true); // optimistic

  useEffect(() => {
    AsyncStorage.getItem("user_role").then((role) => {
      // Same split as the rest of the app (index, FeatureContext, push): "guard"
      // or a resident. Any other value (null, "resident", ...) is a customer, so
      // the two layout guards can never bounce a user back and forth.
      const currentRole = role === "guard" ? "guard" : "customer";
      if (currentRole !== allowedRole) {
        setRoleOk(false);
        router.replace(fallback as any);
      }
    });
  }, [allowedRole, fallback, router]);

  return roleOk;
}
