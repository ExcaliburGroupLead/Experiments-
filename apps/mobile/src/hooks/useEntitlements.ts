import { useEffect, useState } from "react";
import Purchases from "react-native-purchases";
import { isPremium } from "../lib/revenuecat";

export function useEntitlements() {
  const [premium, setPremium] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Purchases.getCustomerInfo()
      .then((info) => {
        if (!active) return;
        setPremium(isPremium(info));
        setLoading(false);
      })
      .catch(() => active && setLoading(false));

    const sub = Purchases.addCustomerInfoUpdateListener((info) => {
      setPremium(isPremium(info));
    });
    return () => {
      active = false;
      sub.remove?.();
    };
  }, []);

  return { premium, loading };
}
