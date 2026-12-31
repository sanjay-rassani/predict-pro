import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../data/feed_store.dart';
import '../data/models.dart';
import '../theme.dart';

class AppHeader extends StatelessWidget {
  const AppHeader({super.key, required this.hasNewGoals, required this.onBell});
  final bool hasNewGoals;
  final VoidCallback onBell;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 10, 6, 8),
      child: Row(
        children: [
          const Icon(Icons.sports_soccer, size: 42, color: Colors.white),
          const SizedBox(width: 10),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(text: 'Football '),
                        TextSpan(text: 'Predictions', style: TextStyle(color: AppColors.sky)),
                      ],
                    ),
                    style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                  ),
                ),
                Text(
                  'Live Scores • Expert Predictions • Goal Alerts',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12, color: AppColors.muted),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Goal alerts',
            onPressed: onBell,
            icon: Badge(isLabelVisible: hasNewGoals, child: const Icon(Icons.notifications)),
          ),
        ],
      ),
    );
  }
}

/// Lets the user choose between the three kinds of prediction.
class SectionPicker extends StatelessWidget {
  const SectionPicker({super.key, required this.selected, required this.onSelected});
  final Section selected;
  final ValueChanged<Section> onSelected;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
      child: Row(
        spacing: 8,
        children: [
          for (final section in Section.values)
            Expanded(
              child: Semantics(
                button: true,
                selected: section == selected,
                child: Material(
                  color: section == selected ? AppColors.brand : AppColors.panel,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: BorderSide(
                      color: section == selected ? const Color(0xFF5B9BFF) : AppColors.line,
                    ),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => onSelected(section),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Column(
                          children: [
                            Text(
                              section.title,
                              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                            ),
                            Text(
                              section.hint,
                              style: TextStyle(
                                fontSize: 11,
                                color: section == selected ? Colors.white70 : AppColors.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class PanelBox extends StatelessWidget {
  const PanelBox({super.key, required this.child, this.padding = EdgeInsets.zero, this.glow = false});
  final Widget child;
  final EdgeInsets padding;
  final bool glow;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 0, 12, 10),
      padding: padding,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: glow ? const Color(0xFF0E3A9E) : AppColors.panel,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: glow ? const Color(0xFF5B9BFF) : AppColors.line),
      ),
      // Lets ink effects show on top of the box colour.
      child: Material(type: MaterialType.transparency, child: child),
    );
  }
}

class Logo extends StatelessWidget {
  const Logo(this.url, {super.key, this.size = 22});
  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    final placeholder = Icon(Icons.shield_outlined, size: size, color: AppColors.muted);
    if (url == null) return placeholder;
    return Image.network(
      url!,
      width: size,
      height: size,
      fit: BoxFit.contain,
      webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
      errorBuilder: (_, _, _) => placeholder,
    );
  }
}

class LivePill extends StatelessWidget {
  const LivePill({super.key});

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
    decoration: BoxDecoration(color: AppColors.live, borderRadius: BorderRadius.circular(8)),
    child: const Text('LIVE', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
  );
}

({String label, Color color, IconData icon})? outcomeStyle(Outcome outcome) => switch (outcome) {
  Outcome.correct => (label: 'Correct', color: AppColors.correct, icon: Icons.check_circle),
  Outcome.wrong => (label: 'Wrong', color: AppColors.live, icon: Icons.cancel),
  Outcome.calledOff => (label: 'Called off', color: AppColors.muted, icon: Icons.block),
  Outcome.pending => null,
};

/// Pull to refresh, plus the loading, error and empty states shared by every tab.
class FeedList extends StatelessWidget {
  const FeedList({
    super.key,
    required this.children,
    this.header = const [],
    required this.emptyIcon,
    required this.emptyText,
  });
  final List<Widget> header;
  final List<Widget> children;
  final IconData emptyIcon;
  final String emptyText;

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FeedStore>();
    final nothingLoaded = store.matches.isEmpty && store.goals.isEmpty;
    return RefreshIndicator(
      onRefresh: store.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.only(top: 4, bottom: 16),
        children: [
          ...header,
          if (store.error != null && !nothingLoaded) _Offline(store.error!),
          if (children.isNotEmpty)
            ...children
          else if (store.loading)
            const Padding(
              padding: EdgeInsets.only(top: 90),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (store.error != null)
            Message(
              icon: Icons.wifi_off,
              text: store.error!,
              action: FilledButton(onPressed: store.refresh, child: const Text('Try again')),
            )
          else
            Message(icon: emptyIcon, text: emptyText),
        ],
      ),
    );
  }
}

class _Offline extends StatelessWidget {
  const _Offline(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => PanelBox(
    padding: const EdgeInsets.all(10),
    child: Text(text, textAlign: TextAlign.center, style: const TextStyle(color: Color(0xFFFCA5A5))),
  );
}

class Message extends StatelessWidget {
  const Message({super.key, required this.icon, required this.text, this.action});
  final IconData icon;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(32, 70, 32, 20),
    child: Column(
      children: [
        Icon(icon, size: 48, color: AppColors.muted),
        const SizedBox(height: 14),
        Text(text, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
        if (action != null) ...[const SizedBox(height: 16), action!],
      ],
    ),
  );
}
