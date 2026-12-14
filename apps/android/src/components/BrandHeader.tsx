import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../context/AppThemeContext';

interface BrandHeaderProps {
  title?: string;
  subtitle?: string;
}

export function BrandHeader({
  title = 'THE BEAUTY CANVAS',
  subtitle = 'Nisha Sharma — Business Dashboard',
}: BrandHeaderProps) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: palette.deepBrown }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: palette.deepBrownMuted }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
