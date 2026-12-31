import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'alerts_screen.dart';
import 'home_screen.dart';
import 'match_screen.dart';
import 'simple_lists.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> with WidgetsBindingObserver {
  int _tab = 0;
  int _seenGoals = 0;
  late final StreamSubscription<Goal> _goals;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _goals = context.read<FeedStore>().newGoals.listen(_showGoal);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _goals.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) context.read<FeedStore>().refresh();
  }

  void _showGoal(Goal goal) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.brand,
          duration: const Duration(seconds: 6),
          // Without this, a pop-up with a button stays until it is tapped.
          persist: false,
          content: Text(
            'GOAL! ${goal.scoreline}\n${goal.scorer}',
            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
          ),
          action: SnackBarAction(
            label: 'View',
            textColor: Colors.white,
            onPressed: () => openMatch(context, goal.matchId),
          ),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    if (_tab == 4) _seenGoals = store.goals.length;
    final hasNewGoals = store.goals.length > _seenGoals;
    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment.topCenter,
            radius: 1.3,
            colors: [Color(0xFF0B2459), AppColors.page],
          ),
        ),
        child: SafeArea(
          bottom: false,
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 640),
              child: Column(
                children: [
                  AppHeader(hasNewGoals: hasNewGoals, onBell: () => setState(() => _tab = 4)),
                  // Goal alerts are the same for every section.
                  if (_tab != 4) SectionPicker(selected: store.section, onSelected: store.choose),
                  Expanded(
                    child: switch (_tab) {
                      0 => const HomeScreen(),
                      1 => const LiveScreen(),
                      2 => const PredictionsScreen(),
                      3 => const ResultsScreen(),
                      _ => const AlertsScreen(),
                    },
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        height: 66,
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.home_rounded), label: 'Home'),
          NavigationDestination(
            icon: Badge(isLabelVisible: store.matches.any((m) => m.isLive), child: const Icon(Icons.sensors)),
            label: 'Live',
          ),
          const NavigationDestination(icon: Icon(Icons.track_changes), label: 'Predictions'),
          const NavigationDestination(icon: Icon(Icons.bar_chart_rounded), label: 'Results'),
          NavigationDestination(
            icon: Badge(isLabelVisible: hasNewGoals, child: const Icon(Icons.notifications_none)),
            label: 'Alerts',
          ),
        ],
      ),
    );
  }
}
