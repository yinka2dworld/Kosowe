import { useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { colors, fonts, radius, shadow, softShadow, tone as getTone, createThemedStyles } from '../theme';
import { useTheme } from '../context/ThemeContext';
import { initials } from '../lib/format';

const SCREEN_HEIGHT = Dimensions.get('window').height;

export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshControl,
  contentStyle,
  style,
  edges = ['top'],
}) {
  const { colors: themeColors } = useTheme();
  const { school, user } = useAuth();
  const navigation = useNavigation();
  const route = useRoute();
  const subscriptionExpired =
    Boolean(school?.subscription) &&
    school.subscription.hasAccess === false &&
    route.name !== 'Billing';
  const canManageBilling = user?.role === 'admin';
  if (subscriptionExpired) {
    return (
      <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: themeColors.bg }, style]}>
        <View style={[padded && styles.scrollContent, contentStyle]}>
          <InfoBanner toneName="danger" icon="lock-closed" title="Subscription ended">
            <View>
              <Text style={[styles.bannerText, { color: themeColors.text }]}>
                Access to school data and features is paused until the school renews.
                {canManageBilling ? '' : ' Ask your school administrator to renew the subscription.'}
              </Text>
              {canManageBilling ? (
                <Button
                  variant="danger"
                  size="sm"
                  onPress={() => navigation.navigate('Billing')}
                  style={{ marginTop: 8, alignSelf: 'flex-start' }}
                >
                  Renew subscription
                </Button>
              ) : null}
            </View>
          </InfoBanner>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: themeColors.bg }, style]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padded && styles.scrollContent, contentStyle]}
          refreshControl={refreshControl}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, padded && styles.scrollContent, contentStyle]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

export function StackHeader({ title, subtitle, right, close = false }) {
  const navigation = useNavigation();
  const { colors: themeColors } = useTheme();
  return (
    <View style={styles.stackHeader}>
      <Pressable
        onPress={() => navigation.goBack()}
        hitSlop={10}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <Ionicons name={close ? 'close' : 'arrow-back'} size={20} color={themeColors.text} />
      </Pressable>
      <View style={styles.flex}>
        <Text style={[styles.stackTitle, { color: themeColors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.stackSubtitle, { color: themeColors.muted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right || null}
    </View>
  );
}

export function PageHeader({ eyebrow, title, description, action, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.pageHeader, style]}>
      <View style={styles.pageHeaderRow}>
        <View style={styles.flex}>
          {eyebrow ? <Text style={[styles.eyebrow, { color: themeColors.brand700 }]}>{eyebrow}</Text> : null}
          <Text style={[styles.pageTitle, { color: themeColors.text }]}>{title}</Text>
        </View>
        {action || null}
      </View>
      {description ? <Text style={[styles.pageDescription, { color: themeColors.muted }]}>{description}</Text> : null}
    </View>
  );
}

export function Card({ children, style, onPress, padded = true }) {
  const { colors: themeColors } = useTheme();
  const base = [
    styles.card,
    { backgroundColor: themeColors.card, borderColor: themeColors.border },
    padded && styles.cardPadded,
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [base, pressed && styles.cardPressed]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

export function SectionHeader({ title, subtitle, action, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.flex}>
        <Text style={[styles.sectionTitle, { color: themeColors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sectionSubtitle, { color: themeColors.muted }]}>{subtitle}</Text> : null}
      </View>
      {action || null}
    </View>
  );
}

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  textStyle,
}) {
  const { colors: themeColors } = useTheme();
  const buttonVariants = {
    primary: { bg: themeColors.primary, border: themeColors.primary, text: themeColors.white, spinner: themeColors.white },
    secondary: { bg: themeColors.card, border: themeColors.borderStrong, text: themeColors.text, spinner: themeColors.primary },
    soft: { bg: themeColors.brand50, border: themeColors.brand100, text: themeColors.brand800, spinner: themeColors.primary },
    ghost: { bg: 'transparent', border: 'transparent', text: themeColors.brand600, spinner: themeColors.brand600 },
    danger: { bg: themeColors.danger, border: themeColors.danger, text: themeColors.white, spinner: themeColors.white },
    dark: { bg: themeColors.chalk, border: themeColors.chalk, text: themeColors.white, spinner: themeColors.white },
  };
  const visual = buttonVariants[variant] || buttonVariants.primary;
  const height = size === 'sm' ? 40 : size === 'lg' ? 54 : 48;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: visual.bg,
          borderColor: visual.border,
          paddingHorizontal: size === 'sm' ? 14 : 18,
        },
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={visual.spinner} />
      ) : (
        <>
          {icon || null}
          {children ? (
            <Text
              style={[
                styles.buttonText,
                { color: visual.text, fontSize: size === 'sm' ? 12 : 13.5 },
                textStyle,
              ]}
            >
              {children}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ name, onPress, toneName = 'neutral', size = 38, style, iconSize = 18 }) {
  const { colors: themeColors } = useTheme();
  const visual =
    toneName === 'brand'
      ? { bg: themeColors.brand50, fg: themeColors.brand600, border: themeColors.brand200 }
      : toneName === 'neutral'
        ? { bg: themeColors.card, fg: themeColors.muted, border: themeColors.border }
        : getTone(toneName);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, backgroundColor: visual.bg, borderColor: visual.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Ionicons name={name} size={iconSize} color={visual.fg} />
    </Pressable>
  );
}

export function Badge({ children, toneName = 'neutral', dot = false, style }) {
  const { colors: themeColors } = useTheme();
  const visual =
    toneName === 'brand'
      ? { bg: themeColors.brand50, fg: themeColors.brand600, border: themeColors.brand200 }
      : toneName === 'neutral'
        ? { bg: themeColors.card, fg: themeColors.muted, border: themeColors.border }
        : getTone(toneName);
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: visual.bg, borderColor: visual.border },
        style,
      ]}
    >
      {dot ? <View style={[styles.badgeDot, { backgroundColor: visual.fg }]} /> : null}
      <Text style={[styles.badgeText, { color: visual.fg }]}>{children}</Text>
    </View>
  );
}

export function Input({
  label,
  hint,
  error,
  secureTextEntry = false,
  multiline = false,
  style,
  inputStyle,
  right,
  ...props
}) {
  const [hidden, setHidden] = useState(secureTextEntry);
  const { colors: themeColors } = useTheme();

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={[styles.label, { color: themeColors.text }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: themeColors.card, borderColor: error ? themeColors.danger : themeColors.borderStrong },
          multiline && styles.inputWrapMultiline,
        ]}
      >
        <TextInput
          {...props}
          multiline={multiline}
          secureTextEntry={secureTextEntry ? hidden : false}
          placeholderTextColor={themeColors.subtle}
          style={[styles.input, { color: themeColors.text }, multiline && styles.inputMultiline, inputStyle]}
        />
        {secureTextEntry ? (
          <Pressable onPress={() => setHidden((value) => !value)} hitSlop={8} style={styles.inputAccessory}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={19}
              color={themeColors.muted}
            />
          </Pressable>
        ) : (
          right || null
        )}
      </View>
      {error ? (
        <Text style={styles.fieldError}>{error}</Text>
      ) : hint ? (
        <Text style={styles.fieldHint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function SelectField({
  label,
  value,
  options = [],
  onChange,
  placeholder = 'Select an option',
  error,
  disabled = false,
  style,
}) {
  useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => String(option.value) === String(value));

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => !disabled && setOpen((current) => !current)}
        style={({ pressed }) => [
          styles.inputWrap,
          error && styles.inputError,
          disabled && styles.disabled,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <Text
          style={[styles.selectText, !selected && styles.placeholderText]}
          numberOfLines={1}
        >
          {selected?.label || placeholder}
        </Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.muted}
        />
      </Pressable>
      {open ? (
        <View style={styles.optionsBox}>
          <ScrollView
            style={styles.optionsScroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {options.length ? (
              options.map((option, index) => {
                const active = String(option.value) === String(value);
                return (
                  <Pressable
                    key={String(option.value)}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      index > 0 && styles.optionBorder,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {option.label}
                      </Text>
                      {option.description ? (
                        <Text style={styles.optionDescription}>{option.description}</Text>
                      ) : null}
                    </View>
                    {active ? (
                      <Ionicons name="checkmark-circle" size={19} color={colors.brand600} />
                    ) : null}
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.optionEmpty}>No options available yet.</Text>
            )}
          </ScrollView>
        </View>
      ) : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function MultiSelectField({
  label,
  values = [],
  options = [],
  onChange,
  placeholder = 'Select options',
  error,
  style,
}) {
  useTheme();
  const [open, setOpen] = useState(false);
  const selectedLabels = options
    .filter((option) => values.includes(String(option.value)))
    .map((option) => option.label);

  function toggle(value) {
    const key = String(value);
    if (values.includes(key)) onChange(values.filter((entry) => entry !== key));
    else onChange([...values, key]);
  }

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [
          styles.inputWrap,
          error && styles.inputError,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.selectText, !selectedLabels.length && styles.placeholderText]}
          numberOfLines={1}
        >
          {selectedLabels.length ? selectedLabels.join(', ') : placeholder}
        </Text>
        <View style={styles.multiMeta}>
          {selectedLabels.length ? (
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{selectedLabels.length}</Text>
            </View>
          ) : null}
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.optionsBox}>
          <ScrollView
            style={styles.optionsScroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {options.length ? (
              options.map((option, index) => {
                const active = values.includes(String(option.value));
                return (
                  <Pressable
                    key={String(option.value)}
                    onPress={() => toggle(option.value)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      index > 0 && styles.optionBorder,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        active && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      {active ? <Ionicons name="checkmark" size={13} color={colors.white} /> : null}
                    </View>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.optionEmpty}>No options available yet.</Text>
            )}
          </ScrollView>
        </View>
      ) : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Search…',
  maxLength,
  style,
}) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.searchWrap, { backgroundColor: themeColors.card, borderColor: themeColors.borderStrong }, style]}>
      <Ionicons name="search" size={17} color={themeColors.subtle} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={themeColors.subtle}
        accessibilityLabel={placeholder}
        maxLength={maxLength}
        style={[styles.searchInput, { color: themeColors.text }]}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          hitSlop={8}
        >
          <Ionicons name="close-circle" size={17} color={themeColors.subtle} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Segmented({ options = [], value, onChange, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.segmentRow, style]}
    >
      {options.map((option) => {
        const active = String(option.value) === String(value);
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              { backgroundColor: active ? themeColors.brand50 : themeColors.card },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? themeColors.brand600 : themeColors.muted },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function StatTile({ label, value, hint, icon, toneName = 'brand', style }) {
  const { colors: themeColors } = useTheme();
  const visual =
    toneName === 'brand'
      ? { bg: themeColors.brand50, fg: themeColors.brand600, border: themeColors.brand200 }
      : getTone(toneName);
  return (
    <View style={[styles.statTile, { backgroundColor: themeColors.card, borderColor: themeColors.border }, style]}>
      <View style={styles.statTop}>
        <View style={[styles.statIcon, { backgroundColor: visual.bg, borderColor: visual.border }]}>
          <Ionicons name={icon} size={15} color={visual.fg} />
        </View>
      </View>
      <Text style={[styles.statValue, { color: themeColors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: themeColors.muted }]}>{label}</Text>
      {hint ? <Text style={[styles.statHint, { color: themeColors.subtle }]}>{hint}</Text> : null}
    </View>
  );
}

export function ProgressBar({ value = 0, color, trackColor, style }) {
  const { colors: themeColors } = useTheme();
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <View style={[styles.progressTrack, { backgroundColor: trackColor || themeColors.brand100 }, style]}>
      <View style={[styles.progressFill, { width: `${width}%`, backgroundColor: color || themeColors.brand500 }]} />
    </View>
  );
}

export function Avatar({ person, name, uri, size = 44, style }) {
  useTheme();
  const label = name || (person ? initials(person) : 'K');
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[{ width: size, height: size, borderRadius: size / 2 }, style]}
      />
    );
  }
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'file-tray-outline', title, description, action, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.empty, style]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={themeColors.brand600} />
      </View>
      <Text style={[styles.emptyTitle, { color: themeColors.text }]}>{title}</Text>
      {description ? <Text style={[styles.emptyDescription, { color: themeColors.muted }]}>{description}</Text> : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading…', style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.loading, style]}>
      <ActivityIndicator color={themeColors.brand600} />
      <Text style={[styles.loadingText, { color: themeColors.muted }]}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.empty, style]}>
      <View style={[styles.emptyIcon, { backgroundColor: themeColors.dangerSoft }]}>
        <Ionicons name="cloud-offline-outline" size={26} color={themeColors.danger} />
      </View>
      <Text style={[styles.emptyTitle, { color: themeColors.text }]}>Something went wrong</Text>
      <Text style={[styles.emptyDescription, { color: themeColors.muted }]}>
        {message || 'Unable to load this page.'}
      </Text>
      {onRetry ? (
        <Button variant="secondary" size="sm" onPress={onRetry} style={{ marginTop: 16 }}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}

export function KeyValue({ label, value, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.keyValue, style]}>
      <Text style={[styles.keyValueLabel, { color: themeColors.muted }]}>{label}</Text>
      <Text style={[styles.keyValueText, { color: themeColors.text }]}>
        {value === null || value === undefined || value === '' ? '—' : value}
      </Text>
    </View>
  );
}

export function Divider({ style }) {
  useTheme();
  return <View style={[styles.divider, style]} />;
}

export function Fab({ onPress, icon = 'add', label, style }) {
  useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.fab, pressed && styles.pressed, style]}
    >
      <Ionicons name={icon} size={22} color={colors.white} />
      {label ? <Text style={styles.fabLabel}>{label}</Text> : null}
    </Pressable>
  );
}

export function Sheet({ visible, onClose, title, description, children, footer }) {
  const insets = useSafeAreaInsets();
  const { colors: themeColors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdropPress} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetAnchor}
        >
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14), backgroundColor: themeColors.card }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.flex}>
                <Text style={[styles.sheetTitle, { color: themeColors.text }]}>{title}</Text>
                {description ? <Text style={[styles.sheetDescription, { color: themeColors.muted }]}>{description}</Text> : null}
              </View>
              <Pressable onPress={onClose} hitSlop={8} style={styles.sheetClose}>
                <Ionicons name="close" size={19} color={themeColors.text} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
            {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function ToggleRow({ label, description, value, onValueChange, style }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.toggleRow, { backgroundColor: themeColors.card }, style]}>
      <View style={styles.flex}>
        <Text style={[styles.toggleLabel, { color: themeColors.text }]}>{label}</Text>
        {description ? <Text style={[styles.toggleDescription, { color: themeColors.muted }]}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: themeColors.borderStrong, true: themeColors.brand400 }}
        thumbColor={value ? themeColors.brand700 : themeColors.white}
      />
    </View>
  );
}

export function InfoBanner({ toneName = 'brand', icon = 'information-circle', title, children, style }) {
  const { tones } = useTheme();
  const visual = tones[toneName] || tones.brand;
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: visual.bg, borderColor: visual.border },
        style,
      ]}
    >
      <Ionicons name={icon} size={18} color={visual.fg} style={styles.bannerIcon} />
      <View style={styles.flex}>
        {title ? <Text style={[styles.bannerTitle, { color: visual.fg }]}>{title}</Text> : null}
        {typeof children === 'string' ? (
          <Text style={[styles.bannerText, { color: visual.fg }]}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

export function ActionRow({ icon, title, subtitle, onPress, right, toneName = 'brand', style }) {
  const { colors: themeColors, tones } = useTheme();
  const visual = tones[toneName] || tones.brand;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.actionRow, pressed && styles.optionPressed, style]}
    >
      <View style={[styles.actionIcon, { backgroundColor: visual.bg, borderColor: visual.border }]}>
        <Ionicons name={icon} size={19} color={visual.fg} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.actionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.actionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right || <Ionicons name="chevron-forward" size={17} color={themeColors.subtle} />}
    </Pressable>
  );
}

export const ui = { SCREEN_HEIGHT };

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: 16, paddingBottom: 34 },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.55 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...softShadow,
  },
  cardPadded: { padding: 16 },
  cardPressed: { opacity: 0.88 },

  stackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stackTitle: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 17,
    color: colors.text,
    letterSpacing: -0.2,
  },
  stackSubtitle: {
    marginTop: 1,
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.muted,
  },

  pageHeader: { marginBottom: 18 },
  pageHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.brand700,
    marginBottom: 5,
  },
  pageTitle: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 25,
    letterSpacing: -0.7,
    color: colors.text,
  },
  pageDescription: {
    marginTop: 5,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 15,
    color: colors.text,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    color: colors.muted,
  },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    alignSelf: 'stretch',
  },
  buttonText: {
    fontFamily: fonts.bold,
    letterSpacing: -0.1,
  },
  iconButton: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeDot: { width: 5, height: 5, borderRadius: 3 },
  badgeText: {
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  field: { marginBottom: 14 },
  label: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    color: colors.text,
    marginBottom: 6,
  },
  inputWrap: {
    minHeight: 48,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWrapMultiline: { minHeight: 96, alignItems: 'flex-start', paddingVertical: 10 },
  input: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    color: colors.text,
    paddingVertical: 0,
    minHeight: 22,
  },
  inputMultiline: {
    minHeight: 76,
    textAlignVertical: 'top',
    paddingTop: 2,
    lineHeight: 20,
  },
  inputAccessory: { paddingLeft: 6 },
  inputError: { borderColor: colors.danger },
  fieldHint: { marginTop: 5, fontFamily: fonts.regular, fontSize: 10.5, color: colors.subtle },
  fieldError: { marginTop: 5, fontFamily: fonts.medium, fontSize: 10.5, color: colors.danger },
  selectText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, color: colors.text },
  placeholderText: { color: colors.subtle },
  multiMeta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: { fontFamily: fonts.bold, fontSize: 10, color: colors.brand800 },
  optionsBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  optionsScroll: { maxHeight: 252 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  optionBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  optionPressed: { backgroundColor: colors.brand50 },
  optionText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.text },
  optionTextActive: { fontFamily: fonts.bold, color: colors.brand800 },
  optionDescription: { marginTop: 1, fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted },
  optionEmpty: { padding: 14, fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.4,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchWrap: {
    height: 44,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.text,
    paddingVertical: 0,
  },

  segmentRow: { gap: 7, paddingVertical: 2, paddingRight: 8 },
  segment: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.muted },
  segmentTextActive: { color: colors.white },

  statTile: {
    backgroundColor: colors.card,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    ...softShadow,
  },
  statTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 20,
    color: colors.text,
    letterSpacing: -0.5,
  },
  statLabel: { marginTop: 2, fontFamily: fonts.semibold, fontSize: 10.5, color: colors.muted },
  statHint: { marginTop: 2, fontFamily: fonts.regular, fontSize: 9.5, color: colors.subtle },

  progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },

  avatar: {
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.display, fontWeight: '700', color: colors.brand800 },

  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 34, paddingHorizontal: 16 },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.brand50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.text,
    textAlign: 'center',
  },
  emptyDescription: {
    marginTop: 5,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  emptyAction: { marginTop: 16 },
  loading: { paddingVertical: 36, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },

  keyValue: { paddingVertical: 7 },
  keyValueLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  keyValueText: {
    marginTop: 2,
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.text,
    lineHeight: 18,
  },

  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },

  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    height: 50,
    minWidth: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    shadowColor: colors.chalk,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  fabLabel: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.white },

  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  backdropPress: { ...StyleSheet.absoluteFillObject },
  sheetAnchor: { width: '100%' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    maxHeight: SCREEN_HEIGHT * 0.9,
    ...shadow,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 17,
    color: colors.text,
    letterSpacing: -0.3,
  },
  sheetDescription: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
  },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: { flexGrow: 0 },
  sheetContent: { paddingHorizontal: 18, paddingBottom: 6 },
  sheetFooter: {
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 4,
  },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  toggleLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text },
  toggleDescription: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.muted,
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  bannerIcon: { marginTop: 1 },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 11.5, marginBottom: 2 },
  bannerText: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17 },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  actionSubtitle: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.muted,
  },
}));
