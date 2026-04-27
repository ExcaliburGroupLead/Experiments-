import React, { useRef, useState } from "react";
import { Pressable, Text, View, ActivityIndicator } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { palette } from "../lib/theme";

interface Props {
  onCapture: (uri: string) => void;
  busy?: boolean;
}

export function PalmCamera({ onCapture, busy }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [capturing, setCapturing] = useState(false);

  if (!permission) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={palette.gold} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View
        style={{
          flex: 1,
          padding: 32,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text
          style={{
            color: palette.ink,
            fontSize: 18,
            textAlign: "center",
            marginBottom: 24,
          }}
        >
          Palm needs camera access to read the lines on your palm.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={{
            paddingHorizontal: 24,
            paddingVertical: 14,
            borderRadius: 999,
            backgroundColor: palette.gold,
          }}
        >
          <Text style={{ color: palette.bg, fontWeight: "600" }}>
            Grant access
          </Text>
        </Pressable>
      </View>
    );
  }

  async function capture() {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        skipProcessing: false,
        exif: false,
      });
      if (photo?.uri) onCapture(photo.uri);
    } finally {
      setCapturing(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          inset: 0,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: "70%",
            aspectRatio: 0.8,
            borderWidth: 2,
            borderColor: palette.goldSoft,
            borderRadius: 24,
            opacity: 0.6,
          }}
        />
      </View>
      <View
        style={{
          position: "absolute",
          bottom: 56,
          left: 0,
          right: 0,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            color: palette.ink,
            marginBottom: 18,
            fontSize: 14,
            opacity: 0.85,
          }}
        >
          Open palm. Bright light. Fingers spread.
        </Text>
        <Pressable
          disabled={busy || capturing}
          onPress={capture}
          style={{
            width: 84,
            height: 84,
            borderRadius: 999,
            borderWidth: 3,
            borderColor: palette.gold,
            backgroundColor: palette.ink,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {(busy || capturing) ? (
            <ActivityIndicator color={palette.bg} />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}
