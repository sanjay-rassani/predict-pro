import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'match_screen.dart';

class AlertsScreen extends StatelessWidget {
  const AlertsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final goals = context.watch<FeedStore>().goals;
    return FeedList(
      emptyIcon: Icons.notifications_none,
      emptyText: 'Goals from the last 24 hours appear here.',
      children: [
        for (final goal in goals)
          PanelBox(
            child: ListTile(
              onTap: () => openMatch(context, goal.matchId),
              leading: const Icon(Icons.sports_soccer),
              title: Text('Goal! ${goal.scoreline}'),
              subtitle: Text(goal.scorer, style: const TextStyle(color: AppColors.muted)),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}
