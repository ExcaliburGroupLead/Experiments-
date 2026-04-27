import React, { useState } from "react";
import { useRouter } from "expo-router";
import { PaywallSheet } from "@/components/PaywallSheet";

export default function PaywallRoute() {
  const router = useRouter();
  const [visible, setVisible] = useState(true);

  function close() {
    setVisible(false);
    router.back();
  }

  return (
    <PaywallSheet
      visible={visible}
      onClose={close}
      onUnlocked={close}
    />
  );
}
