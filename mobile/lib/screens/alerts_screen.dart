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
    final store = context.watch<FeedStore>();
    final goals = store.goals;
    return FeedList(
      emptyIcon: Icons.notifications_none,
      emptyText: 'Goals from the last 24 hours appear here.',
      header: [
        PanelBox(
          child: SwitchListTile(
            value: store.alertsOn,
            onChanged: store.setAlerts,
            secondary: Icon(store.alertsOn ? Icons.notifications_active : Icons.notifications_off),
            title: const Text('Goal notifications'),
            subtitle: Text(
              store.alertsOn ? 'On, with sound' : 'Off',
              style: const TextStyle(color: AppColors.muted),
            ),
          ),
        ),
      ],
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
