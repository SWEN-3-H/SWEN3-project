import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, DEFAULT_LABEL_COLOR } from './theme';

/** Entspricht der Komponente label-chip der Website. */
export function LabelChip({ name, color, onPress }) {
  const content = (
    <View style={[styles.chip, { backgroundColor: color || DEFAULT_LABEL_COLOR }]}>
      <Text style={styles.chipText}>{name}</Text>
    </View>
  );
  if (!onPress) {
    return content;
  }
  return <Pressable onPress={onPress}>{content}</Pressable>;
}

export function Button({ title, onPress, disabled, kind = 'primary', style }) {
  const isPrimary = kind === 'primary';
  const isDanger = kind === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        isPrimary && styles.buttonPrimary,
        isDanger && styles.buttonDanger,
        !isPrimary && !isDanger && styles.buttonPlain,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          isPrimary && { color: '#fff' },
          isDanger && { color: colors.error },
          !isPrimary && !isDanger && { color: colors.primary },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Card({ title, children, style }) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function ScreenTitle({ children }) {
  return <Text style={styles.screenTitle}>{children}</Text>;
}

export function ErrorText({ children }) {
  if (!children) {
    return null;
  }
  return <Text style={styles.error}>{children}</Text>;
}

/** Entspricht der Snackbar der Website. */
export function Toast({ message, onHide }) {
  useEffect(() => {
    if (!message) {
      return undefined;
    }
    const timer = setTimeout(onHide, 2500);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) {
    return null;
  }
  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <View style={styles.toast}>
        <Text style={styles.toastText}>{message}</Text>
      </View>
    </View>
  );
}

export const inputStyle = {
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: '#fff',
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  fontSize: 16,
  color: colors.text,
};

const styles = StyleSheet.create({
  chip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
    marginTop: 6,
  },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  button: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonDanger: { backgroundColor: '#fdecea' },
  buttonPlain: { backgroundColor: '#eceefb' },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.75 },
  buttonText: { fontSize: 15, fontWeight: '600' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8, textTransform: 'uppercase' },
  screenTitle: { fontSize: 26, fontWeight: '700', color: colors.text, marginBottom: 12 },
  error: { color: colors.error, fontSize: 13, marginTop: 6 },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' },
  toast: { backgroundColor: '#323232', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  toastText: { color: '#fff', fontSize: 14 },
});
