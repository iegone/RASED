import { useCallback, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider } from '@/context/session-context';
import { BrandedLaunch } from '@/components/branded-launch';

export default function RootLayout() {
  const [showBrandLaunch, setShowBrandLaunch] = useState(true);
  const finishBrandLaunch = useCallback(() => setShowBrandLaunch(false), []);

  return (
    <SessionProvider>
      <StatusBar style={showBrandLaunch ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
      </Stack>
      {showBrandLaunch ? <BrandedLaunch onFinish={finishBrandLaunch} /> : null}
    </SessionProvider>
  );
}
