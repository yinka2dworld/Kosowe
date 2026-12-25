import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './ThemeContext';
import { colors, fonts, radius, shadow, createThemedStyles } from '../theme';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const { colors: themeColors } = useTheme();
  const [toast, setToast] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-14)).current;
  const timer = useRef(null);

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -10, duration: 160, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const show = useCallback(
    (message, type = 'success') => {
      if (!message) return;
      if (timer.current) clearTimeout(timer.current);
      setToast({ message: String(message), type });
      opacity.setValue(0);
      translateY.setValue(-14);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
      timer.current = setTimeout(hide, 3400);
    },
    [hide, opacity, translateY]
  );

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  const toastVisuals = {
    success: { icon: 'checkmark-circle', color: themeColors.brand600 },
    error: { icon: 'alert-circle', color: themeColors.danger },
    info: { icon: 'information-circle', color: themeColors.info },
  };
  const visual = toastVisuals[toast?.type] || toastVisuals.info;

  return (
    <ToastContext.Provider value={{ show }}>
      <View style={styles.root}>{children}</View>
      {toast ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toast,
            { top: insets.top + 8, opacity, transform: [{ translateY }] },
          ]}
        >
          <View style={[styles.accent, { backgroundColor: visual.color }]} />
          <Ionicons name={visual.icon} size={19} color={visual.color} />
          <Text style={styles.text} numberOfLines={4}>
            {toast.message}
          </Text>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const styles = createThemedStyles(() => ({
  root: { flex: 1 },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingLeft: 18,
    overflow: 'hidden',
    ...shadow,
    zIndex: 1000,
    elevation: 12,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  text: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.text,
  },
}));
