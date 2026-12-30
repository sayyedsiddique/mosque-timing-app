import React from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

export const headingFont = 'JuliusSansOne-Regular';
const styles = StyleSheet.create({
  body: { fontFamily: 'Abel-Regular' },
  heading: { fontFamily: headingFont },
  regular: { fontWeight: '400' },
});

export function AppText({ style, ...props }: TextProps) {
  return (
    <Text
      {...props}
      style={[
        props.accessibilityRole === 'header' ? styles.heading : styles.body,
        style,
        styles.regular,
      ]}
    />
  );
}
