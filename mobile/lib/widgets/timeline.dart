import 'package:flutter/material.dart';

import '../data/models.dart';
import '../theme.dart';

Widget eventIcon(EventKind kind, {double size = 18}) => switch (kind) {
  EventKind.goal => Icon(Icons.sports_soccer, size: size, color: Colors.white),
  EventKind.yellowCard => _card(const Color(0xFFFACC15), size),
  EventKind.redCard => _card(AppColors.live, size),
  EventKind.substitution => Icon(Icons.swap_vert, size: size, color: AppColors.correct),
  EventKind.other => Icon(Icons.info_outline, size: size, color: AppColors.muted),
};

Widget _card(Color color, double size) => SizedBox(
  width: size,
  child: Center(
    child: Container(
      width: size * 0.6,
      height: size * 0.8,
      decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2)),
    ),
  ),
);

/// Goals and cards along the 90 minutes: home team above the line, away team below.
class MatchTimeline extends StatelessWidget {
  const MatchTimeline(this.match, {super.key});
  final Match match;

  @override
  Widget build(BuildContext context) {
    final marks = match.events.where(
      (e) => const [EventKind.goal, EventKind.yellowCard, EventKind.redCard].contains(e.kind),
    );
    return SizedBox(
      height: 62,
      child: LayoutBuilder(
        builder: (context, box) {
          double x(int minute) => (minute / 90).clamp(0.0, 1.0) * (box.maxWidth - 16);
          return Stack(
            children: [
              Positioned(
                left: 8,
                right: 8,
                top: 28,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(3),
                  child: LinearProgressIndicator(
                    value: ((match.minute ?? 0) / 90).clamp(0.0, 1.0),
                    minHeight: 6,
                    backgroundColor: AppColors.raised,
                    color: AppColors.brand,
                  ),
                ),
              ),
              for (final e in marks)
                Positioned(
                  left: x(e.minute),
                  top: e.isHome ? 6 : 38,
                  child: Tooltip(
                    message: '${e.clock} ${e.player ?? ''}',
                    child: eventIcon(e.kind, size: 16),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
