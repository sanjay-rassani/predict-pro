import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/match_list.dart';
import 'match_screen.dart';

enum HomeFilter { all, live, upcoming, finished }

bool sameDay(DateTime a, DateTime b) => a.year == b.year && a.month == b.month && a.day == b.day;

/// Without a chosen day, "All" means today and later, plus anything still being played.
List<Match> filterMatches(List<Match> matches, HomeFilter filter, DateTime? day, DateTime now) {
  final today = DateTime(now.year, now.month, now.day);
  final result = matches.where((m) {
    if (day != null && !sameDay(m.kickoff, day)) return false;
    return switch (filter) {
      HomeFilter.all => day != null || m.isLive || !m.kickoff.isBefore(today),
      HomeFilter.live => m.isLive,
      HomeFilter.upcoming => m.phase == Phase.upcoming,
      HomeFilter.finished => m.phase == Phase.finished,
    };
  }).toList();
  return filter == HomeFilter.finished ? result.reversed.toList() : result;
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  HomeFilter _filter = HomeFilter.all;
  DateTime? _day;

  Future<void> _pickDay() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _day ?? now,
      firstDate: now.subtract(const Duration(days: 14)),
      lastDate: now.add(const Duration(days: 13)),
    );
    if (picked != null) setState(() => _day = picked);
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    final now = DateTime.now();
    final shown = filterMatches(store.sectionMatches, _filter, _day, now);
    int count(HomeFilter f) => filterMatches(store.sectionMatches, f, _day, now).length;
    final lastGoal = store.goals.firstOrNull;
    final goalIsFresh = lastGoal != null && now.difference(lastGoal.at).inMinutes < 15;

    return FeedList(
      emptyIcon: Icons.event_busy,
      emptyText: _day == null
          ? 'No matches here yet. New predictions appear automatically.'
          : 'No predictions on ${DateFormat('d MMMM').format(_day!)}.',
      header: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
          child: Row(
            children: [
              for (final (filter, label) in [
                (HomeFilter.all, 'All'),
                (HomeFilter.live, 'Live (${count(HomeFilter.live)})'),
                (HomeFilter.upcoming, 'Upcoming (${count(HomeFilter.upcoming)})'),
                (HomeFilter.finished, 'Finished'),
              ])
                _Pill(
                  label: label,
                  selected: _filter == filter,
                  dot: filter == HomeFilter.live,
                  onTap: () => setState(() => _filter = filter),
                ),
              _Pill(
                label: _day == null ? 'Calendar' : DateFormat('d MMM').format(_day!),
                icon: _day == null ? Icons.calendar_month : Icons.close,
                selected: _day != null,
                onTap: _day == null ? _pickDay : () => setState(() => _day = null),
              ),
            ],
          ),
        ),
        if (goalIsFresh) _GoalBanner(lastGoal),
        if (store.live.isNotEmpty && _day == null) LiveTrackerCard(store.live.first),
      ],
      children: leagueSections(shown, store.section),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({
    required this.label,
    required this.selected,
    required this.onTap,
    this.dot = false,
    this.icon,
  });
  final String label;
  final bool selected;
  final bool dot;
  final IconData? icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Material(
        color: selected ? AppColors.brand : AppColors.panel,
        shape: StadiumBorder(
          side: BorderSide(color: selected ? const Color(0xFF5B9BFF) : AppColors.line),
        ),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
            child: Row(
              children: [
                if (dot) const Icon(Icons.circle, size: 9, color: AppColors.live),
                if (icon != null) Icon(icon, size: 16),
                if (dot || icon != null) const SizedBox(width: 6),
                Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GoalBanner extends StatelessWidget {
  const _GoalBanner(this.goal);
  final Goal goal;

  @override
  Widget build(BuildContext context) => PanelBox(
    glow: true,
    child: ListTile(
      onTap: () => openMatch(context, goal.matchId),
      leading: const Icon(Icons.sports_soccer, size: 36),
      title: Text('GOAL!  ${goal.scoreline}', style: const TextStyle(fontWeight: FontWeight.w700)),
      subtitle: Text(goal.scorer),
      trailing: const Icon(Icons.chevron_right),
    ),
  );
}

class LiveTrackerCard extends StatelessWidget {
  const LiveTrackerCard(this.match, {super.key});
  final Match match;

  @override
  Widget build(BuildContext context) => PanelBox(
    child: InkWell(
      onTap: () => openMatch(context, match.id),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
        child: Column(
          children: [
            Row(
              children: [
                const Icon(Icons.bar_chart_rounded, color: AppColors.sky),
                const SizedBox(width: 6),
                const Text('Live Tracker', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const Spacer(),
                const LivePill(),
                const SizedBox(width: 6),
                Text(match.clock, style: const TextStyle(color: AppColors.correct, fontWeight: FontWeight.w700)),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Logo(match.home.logo, size: 28),
                const SizedBox(width: 8),
                Expanded(child: Text(match.home.name, maxLines: 2)),
                Text('${match.score ?? ''}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                Expanded(child: Text(match.away.name, maxLines: 2, textAlign: TextAlign.end)),
                const SizedBox(width: 8),
                Logo(match.away.logo, size: 28),
              ],
            ),
            LiveTimeline(match),
          ],
        ),
      ),
    ),
  );
}
