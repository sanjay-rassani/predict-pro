import 'package:flutter/material.dart';

abstract final class AppColors {
  static const page = Color(0xFF030A1C);
  static const panel = Color(0xFF081530);
  static const raised = Color(0xFF0D1F42);
  static const line = Color(0xFF1E3F7A);
  static const brand = Color(0xFF2563EB);
  static const sky = Color(0xFF5CC8FF);
  static const muted = Color(0xFF8EA3C7);
  static const live = Color(0xFFDC2626);
  static const correct = Color(0xFF22C55E);
}

ThemeData buildTheme() {
  return ThemeData(
    brightness: Brightness.dark,
    scaffoldBackgroundColor: AppColors.page,
    colorScheme: const ColorScheme.dark(
      primary: AppColors.brand,
      onPrimary: Colors.white,
      surface: AppColors.panel,
      onSurface: Colors.white,
      error: AppColors.live,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.page,
      surfaceTintColor: Colors.transparent,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.panel,
      indicatorColor: AppColors.brand.withValues(alpha: 0.35),
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? AppColors.sky : Colors.white),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(
          fontSize: 12,
          color: s.contains(WidgetState.selected) ? AppColors.sky : Colors.white,
        ),
      ),
    ),
  );
}
