import { BRAND_PALETTE } from '@beauty-canvas/shared-constants';
import { StyleSheet, Text, View } from 'react-native';

interface BrandHeaderProps {
  title?: string;
  subtitle?: string;
}

export function BrandHeader({
  title = 'THE BEAUTY CANVAS',
  subtitle = 'Nisha Sharma — Business Dashboard',
}: BrandHeaderProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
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
    color: BRAND_PALETTE.deepBrown,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 11,
    letterSpacing: 0.8,
    color: BRAND_PALETTE.deepBrownMuted,
    textTransform: 'uppercase',
  },
});
