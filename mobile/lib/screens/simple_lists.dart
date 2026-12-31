import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/match_list.dart';
import 'home_screen.dart';

class LiveScreen extends StatelessWidget {
  const LiveScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    final live = store.live;
    return FeedList(
      emptyIcon: Icons.sensors_off,
      emptyText: 'No live matches right now.',
      children: [for (final m in live) LiveTrackerCard(m, key: ValueKey(m.id)), ...leagueSections(live, store.section)],
    );
  }
}

class PredictionsScreen extends StatelessWidget {
  const PredictionsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    final open = store.sectionMatches
        .where((m) => m.isLive || m.phase == Phase.upcoming)
        .toList();
    return FeedList(
      emptyIcon: Icons.track_changes,
      emptyText: 'No open predictions. New ones appear automatically.',
      children: leagueSections(open, store.section),
    );
  }
}

class ResultsScreen extends StatelessWidget {
  const ResultsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    final finished = store.sectionMatches.reversed
        .where((m) => m.phase == Phase.finished)
        .toList();
    final accuracy = store.accuracy[store.section];
    return FeedList(
      emptyIcon: Icons.bar_chart_rounded,
      emptyText: 'Finished matches appear here with the final result.',
      header: [
        if (accuracy != null && accuracy.percent != null)
          PanelBox(
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: Row(
              children: [
                _Stat('${accuracy.percent}%', 'Accuracy', AppColors.sky),
                _Stat('${accuracy.correct}', 'Correct', AppColors.correct),
                _Stat('${accuracy.wrong}', 'Wrong', AppColors.live),
              ],
            ),
          ),
      ],
      children: leagueSections(finished, store.section),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.value, this.label, this.color);
  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      children: [
        Text(value, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: color)),
        Text(label, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
      ],
    ),
  );
}
