import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { useSession } from '@/context/session-context';

type BrandedLaunchProps = {
  onFinish(): void;
};

export function BrandedLaunch({ onFinish }: BrandedLaunchProps) {
  const [opacity] = useState(() => new Animated.Value(1));
  const { loading } = useSession();

  useEffect(() => {
    if (loading) return;

    const animation = Animated.timing(opacity, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) onFinish();
    });

    return () => animation.stop();
  }, [loading, onFinish, opacity]);

  return (
    <Animated.View pointerEvents="none" style={[styles.overlay, { opacity }]}>
      <View style={styles.logoFrame}>
        <Image
          accessibilityLabel="شعار RASED"
          resizeMode="contain"
          source={require('../../assets/images/rased-splash-transparent.png')}
          style={styles.logo}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    alignItems: 'center',
    backgroundColor: '#0A554B',
    justifyContent: 'center',
    zIndex: 1000,
  },
  logoFrame: {
    aspectRatio: 793 / 769,
    maxWidth: 300,
    width: '58%',
  },
  logo: {
    height: '100%',
    width: '100%',
  },
});
