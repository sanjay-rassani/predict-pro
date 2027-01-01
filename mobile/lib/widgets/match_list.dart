import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../data/models.dart';
import '../screens/match_screen.dart';
import '../theme.dart';
import 'common.dart';

/// The big leagues first, in this order. API-Football league ids.
const _topLeagues = [2, 39, 140, 135, 78, 61, 3, 848];

List<Widget> leagueSections(List<Match> matches, Section section) {
  final groups = <int, List<Match>>{};
  for (final m in matches) {
    groups.putIfAbsent(m.league.id, () => []).add(m);
  }
  int rank(int id) => _topLeagues.contains(id) ? _topLeagues.indexOf(id) : _topLeagues.length;
  final ids = groups.keys.toList()
    ..sort((a, b) {
      final byRank = rank(a).compareTo(rank(b));
      return byRank != 0
          ? byRank
          : groups[a]!.first.league.name.compareTo(groups[b]!.first.league.name);
    });
  return [
    for (final id in ids) LeagueSection(key: ValueKey(id), matches: groups[id]!, section: section),
  ];
}

class LeagueSection extends StatefulWidget {
  const LeagueSection({super.key, required this.matches, required this.section});
  final List<Match> matches;
  final Section section;

  @override
  State<LeagueSection> createState() => _LeagueSectionState();
}

class _LeagueSectionState extends State<LeagueSection> {
  static const _collapsed = 4;
  bool _all = false;

  @override
  Widget build(BuildContext context) {
    final league = widget.matches.first.league;
    final total = widget.matches.length;
    final shown = _all ? widget.matches : widget.matches.take(_collapsed);
    return PanelBox(
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 8, 6, 8),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(5),
                  ),
                  child: Logo(league.logo),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: Text.rich(
                    TextSpan(
                      text: league.name,
                      children: [
                        if (league.country != null)
                          TextSpan(
                            text: '  ${league.country}',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w400,
                              color: AppColors.muted,
                            ),
                          ),
                      ],
                    ),
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
                if (total > _collapsed)
                  TextButton(
                    onPressed: () => setState(() => _all = !_all),
                    child: Text(_all ? 'Show less' : 'See All ($total)'),
                  ),
              ],
            ),
          ),
          for (final m in shown) MatchRow(m, section: widget.section),
        ],
      ),
    );
  }
}

class MatchRow extends StatelessWidget {
  const MatchRow(this.match, {super.key, required this.section});
  final Match match;
  final Section section;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => openMatch(context, match.id),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 9),
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: Color(0x661E3F7A))),
        ),
        child: Row(
          children: [
            SizedBox(width: 42, child: _Clock(match)),
            Expanded(child: _TeamName(match.home, alignEnd: true)),
            Container(
              constraints: const BoxConstraints(minWidth: 40),
              margin: const EdgeInsets.symmetric(horizontal: 4),
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              decoration: match.score == null
                  ? null
                  : BoxDecoration(
                      color: AppColors.raised,
                      borderRadius: BorderRadius.circular(6),
                    ),
              child: Text(
                match.score?.toString() ?? 'VS',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: match.score == null ? AppColors.muted : Colors.white,
                ),
              ),
            ),
            Expanded(child: _TeamName(match.away)),
            const SizedBox(width: 5),
            if (match.picks[section] case final pick?) PredictionPill(pick),
          ],
        ),
      ),
    );
  }
}

class _Clock extends StatelessWidget {
  const _Clock(this.match);
  final Match match;

  @override
  Widget build(BuildContext context) {
    const small = TextStyle(fontSize: 11, color: AppColors.muted);
    if (match.isLive) {
      return Column(
        children: [
          const LivePill(),
          Text(
            match.clock,
            style: const TextStyle(fontSize: 12, color: AppColors.correct, fontWeight: FontWeight.w700),
          ),
        ],
      );
    }
    final now = DateTime.now();
    final k = match.kickoff;
    final isToday = k.year == now.year && k.month == now.month && k.day == now.day;
    return Column(
      children: [
        Text(
          switch (match.phase) {
            Phase.finished => 'FT',
            Phase.calledOff => 'Off',
            _ => DateFormat('HH:mm').format(k),
          },
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
        if (!isToday) Text(DateFormat('d MMM').format(k), style: small),
      ],
    );
  }
}

class _TeamName extends StatelessWidget {
  const _TeamName(this.team, {this.alignEnd = false});
  final Team team;
  final bool alignEnd;

  @override
  Widget build(BuildContext context) {
    final children = [
      Flexible(
        child: Text(
          team.name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          textAlign: alignEnd ? TextAlign.end : TextAlign.start,
          style: const TextStyle(fontSize: 11.5, height: 1.15),
        ),
      ),
      const SizedBox(width: 4),
      Logo(team.logo, size: 20),
    ];
    return Row(
      mainAxisAlignment: alignEnd ? MainAxisAlignment.end : MainAxisAlignment.start,
      children: alignEnd ? children : children.reversed.toList(),
    );
  }
}

class PredictionPill extends StatelessWidget {
  const PredictionPill(this.pick, {super.key});
  final Pick pick;

  @override
  Widget build(BuildContext context) {
    final outcome = outcomeStyle(pick.outcome);
    final color = outcome?.color ?? const Color(0xFF5B9BFF);
    return Semantics(
      label: 'Prediction ${pick.text}${pick.odds == null ? '' : ', odds ${pick.odds}'}${outcome == null ? '' : ', ${outcome.label}'}',
      excludeSemantics: true,
      child: Container(
        width: 60,
        padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 3),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: color),
        ),
        child: Column(
          children: [
            Text(outcome?.label ?? 'Prediction', style: const TextStyle(fontSize: 10)),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                pick.text,
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
              ),
            ),
            if (pick.odds != null)
              Text(
                pick.odds!,
                style: const TextStyle(fontSize: 11, color: AppColors.sky, fontWeight: FontWeight.w700),
              ),
          ],
        ),
      ),
    );
  }
}
