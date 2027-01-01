import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/timeline.dart';

void openMatch(BuildContext context, int id) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => MatchScreen(id)));

/// Loads the match with its events, and loads it again whenever the feed changes.
class MatchLoader extends StatefulWidget {
  const MatchLoader({super.key, required this.id, required this.builder});
  final int id;
  final Widget Function(Match? match, String? error, VoidCallback retry) builder;

  @override
  State<MatchLoader> createState() => _MatchLoaderState();
}

class _MatchLoaderState extends State<MatchLoader> {
  Match? _match;
  String? _error;
  Match? _fromFeed;

  Future<void> _load() async {
    try {
      final match = await context.read<FeedStore>().api.match(widget.id);
      if (!mounted) return;
      setState(() {
        _match = match;
        _error = null;
      });
    } on Object catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final latest = context.watch<FeedStore>().matches.where((m) => m.id == widget.id).firstOrNull;
    if (latest != null && latest.events.isNotEmpty) {
      _match = latest;
    } else if (_match == null || !identical(latest, _fromFeed)) {
      _load();
    }
    _fromFeed = latest;
  }

  @override
  Widget build(BuildContext context) => widget.builder(_match, _error, _load);
}

class LiveTimeline extends StatelessWidget {
  const LiveTimeline(this.match, {super.key});
  final Match match;

  @override
  Widget build(BuildContext context) => MatchLoader(
    key: ValueKey(match.id),
    id: match.id,
    builder: (full, _, _) => MatchTimeline(full ?? match),
  );
}

class MatchScreen extends StatelessWidget {
  const MatchScreen(this.id, {super.key});
  final int id;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Match Details')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: MatchLoader(
              id: id,
              builder: (match, error, retry) {
                if (match != null) return _Details(match);
                if (error == null) return const Center(child: CircularProgressIndicator());
                return Message(
                  icon: Icons.error_outline,
                  text: error,
                  action: FilledButton(onPressed: retry, child: const Text('Try again')),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class _Details extends StatelessWidget {
  const _Details(this.match);
  final Match match;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.symmetric(vertical: 8),
      children: [
        PanelBox(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Text(match.league.name, style: const TextStyle(color: AppColors.muted)),
              const SizedBox(height: 14),
              Row(
                children: [
                  _BigTeam(match.home),
                  Column(
                    children: [
                      if (match.isLive) const LivePill(),
                      Text(
                        match.score?.toString() ?? DateFormat('HH:mm').format(match.kickoff),
                        style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800),
                      ),
                      Text(
                        switch (match.phase) {
                          Phase.live => match.clock,
                          Phase.finished => 'Full time',
                          Phase.calledOff => 'Called off',
                          Phase.upcoming => DateFormat('EEE d MMM').format(match.kickoff),
                        },
                        style: TextStyle(color: match.isLive ? AppColors.correct : AppColors.muted),
                      ),
                      if (match.halftime != null)
                        Text('HT ${match.halftime}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                    ],
                  ),
                  _BigTeam(match.away),
                ],
              ),
              if (match.score != null) MatchTimeline(match),
            ],
          ),
        ),
        for (final MapEntry(key: section, value: pick) in match.picks.entries)
          _PickBox(section, pick),
        if (match.score != null)
          PanelBox(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Match events', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                if (match.events.isEmpty)
                  const Text('No events yet', style: TextStyle(color: AppColors.muted)),
                for (final e in match.events.reversed) _EventRow(e, match),
              ],
            ),
          ),
      ],
    );
  }
}

class _PickBox extends StatelessWidget {
  const _PickBox(this.section, this.pick);
  final Section section;
  final Pick pick;

  @override
  Widget build(BuildContext context) {
    final outcome = outcomeStyle(pick.outcome);
    final note = [?pick.meaning, if (pick.odds != null) 'Odds ${pick.odds}', ?outcome?.label].join(' · ');
    return PanelBox(
      glow: outcome == null,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          Icon(outcome?.icon ?? Icons.track_changes, color: outcome?.color ?? Colors.white),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(section.title),
                if (note.isNotEmpty)
                  Text(note, style: TextStyle(fontSize: 12, color: outcome?.color ?? Colors.white70)),
              ],
            ),
          ),
          Text(pick.text, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        ],
      ),
    );
  }
}

class _BigTeam extends StatelessWidget {
  const _BigTeam(this.team);
  final Team team;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      children: [
        Logo(team.logo, size: 58),
        const SizedBox(height: 8),
        Text(team.name, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600)),
      ],
    ),
  );
}

class _EventRow extends StatelessWidget {
  const _EventRow(this.event, this.match);
  final MatchEvent event;
  final Match match;

  @override
  Widget build(BuildContext context) {
    final team = event.isHome ? match.home : match.away;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          SizedBox(
            width: 48,
            child: Text(event.clock, style: const TextStyle(color: AppColors.correct, fontWeight: FontWeight.w700)),
          ),
          eventIcon(event.kind),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(event.player ?? event.detail),
                Text('${team.name} · ${event.detail}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
