import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'data/feed_store.dart';
import 'screens/shell.dart';
import 'theme.dart';

void main() => runApp(
  ChangeNotifierProvider(create: (_) => FeedStore()..start(), child: const FootballPredictionsApp()),
);

class FootballPredictionsApp extends StatelessWidget {
  const FootballPredictionsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Football Predictions',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const Shell(),
    );
  }
}
