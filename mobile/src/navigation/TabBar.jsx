import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, softShadow, createThemedStyles } from '../theme';
import { useTheme } from '../context/ThemeContext';

/**
 * Every bottom tab is registered with a name ending in `Tab`. The metadata
 * here keeps icons and labels consistent across the admin, teacher and office
 * navigators.
 */
const TAB_META = {
  HomeTab: { label: 'Home', icon: 'home', outline: 'home-outline' },
  StudentsTab: { label: 'Students', icon: 'people', outline: 'people-outline' },
  AcademicsTab: { label: 'Academics', icon: 'school', outline: 'school-outline' },
  FeesTab: { label: 'Fees', icon: 'wallet', outline: 'wallet-outline' },
  AnnouncementsTab: { label: 'News', icon: 'megaphone', outline: 'megaphone-outline' },
  AttendanceTab: { label: 'Attendance', icon: 'calendar-clear', outline: 'calendar-clear-outline' },
  ResultsTab: { label: 'Results', icon: 'document-text', outline: 'document-text-outline' },
  NewsTab: { label: 'News', icon: 'megaphone', outline: 'megaphone-outline' },
  ProfileTab: { label: 'Profile', icon: 'person-circle', outline: 'person-circle-outline' },
  MoreTab: { label: 'More', icon: 'grid', outline: 'grid-outline' },
};

export function AppTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { colors: themeColors } = useTheme();

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: themeColors.bg },
      ]}
    >
      <View style={[styles.bar, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
        {state.routes.map((route, index) => {
          const descriptor = descriptors[route.key];
          const focused = state.index === index;
          const meta = TAB_META[route.name] || {
            label: descriptor.options.title || route.name,
            icon: 'ellipse',
            outline: 'ellipse-outline',
          };

          function onPress() {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          }

          function onLongPress() {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          }

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={descriptor.options.tabBarAccessibilityLabel || meta.label}
              testID={descriptor.options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tab,
                focused && { backgroundColor: themeColors.brand50 },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={focused ? meta.icon : meta.outline}
                size={19}
                color={focused ? themeColors.brand600 : themeColors.subtle}
              />
              <Text
                style={[styles.label, { color: themeColors.subtle }, focused && { color: themeColors.brand600 }]}
                numberOfLines={1}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = createThemedStyles(() => ({
  wrapper: {
    paddingHorizontal: 12,
    paddingTop: 7,
    backgroundColor: colors.bg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 2,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 5,
    paddingVertical: 6,
    ...softShadow,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 5,
    borderRadius: radius.md,
  },
  tabActive: { backgroundColor: colors.brand50 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 8.5,
    letterSpacing: 0.1,
    color: colors.subtle,
  },
  labelActive: { fontFamily: fonts.bold, color: colors.brand800 },
  pressed: { opacity: 0.72 },
}));
