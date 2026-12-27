import 'package:flutter/foundation.dart';

/// Set at build time: --dart-define=API_BASE_URL=https://api.example.com
String get apiBaseUrl {
  const fromBuild = String.fromEnvironment('API_BASE_URL');
  if (fromBuild.isNotEmpty) return fromBuild.replaceAll(RegExp(r'/+$'), '');
  // The Android emulator reaches this computer through 10.0.2.2.
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
    return 'http://10.0.2.2:3001';
  }
  return 'http://localhost:3001';
}
