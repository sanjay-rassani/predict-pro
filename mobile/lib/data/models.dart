enum Phase { upcoming, live, finished, calledOff }

enum Outcome { pending, correct, wrong, calledOff }

/// The three kinds of prediction. Each one is its own section in the app.
enum Section {
  winner('Final Result', '1  X  2'),
  goals('Over / Under', 'Goals'),
  giant('Giant Killing', 'Surprises');

  const Section(this.title, this.hint);
  final String title;
  final String hint;
}

class Pick {
  const Pick(this.text, this.outcome, {this.meaning, this.odds});
  final String text;
  final Outcome outcome;

  /// Explains a short pick such as "1".
  final String? meaning;

  /// Ready to show, such as "4.50".
  final String? odds;
}

class Score {
  const Score(this.home, this.away);
  final int home;
  final int away;

  static Score? parse(dynamic json) =>
      json == null ? null : Score(json['home'] as int, json['away'] as int);

  @override
  String toString() => '$home - $away';
}

class Team {
  const Team(this.name, this.logo);
  final String name;
  final String? logo;

  factory Team.fromJson(Map<String, dynamic> json) =>
      Team(json['name'] as String, json['logo'] as String?);
}

class League {
  const League({required this.id, required this.name, this.country, this.logo});
  final int id;
  final String name;
  final String? country;
  final String? logo;
}

enum EventKind { goal, yellowCard, redCard, substitution, other }

class MatchEvent {
  const MatchEvent({
    required this.minute,
    this.extra,
    required this.isHome,
    required this.kind,
    required this.detail,
    this.player,
    this.assist,
  });
  final int minute;
  final int? extra;
  final bool isHome;
  final EventKind kind;
  final String detail;
  final String? player;
  final String? assist;

  String get clock => extra == null ? "$minute'" : "$minute+$extra'";

  factory MatchEvent.fromJson(Map<String, dynamic> json) {
    final type = (json['type'] as String? ?? '').toLowerCase();
    final detail = json['detail'] as String? ?? '';
    final noGoal = detail == 'Missed Penalty' || json['shootout'] == true;
    return MatchEvent(
      minute: json['minute'] as int? ?? 0,
      extra: json['extra'] as int?,
      isHome: json['side'] == 'home',
      kind: switch (type) {
        'goal' when !noGoal => EventKind.goal,
        'card' => detail.toLowerCase().contains('red') ? EventKind.redCard : EventKind.yellowCard,
        'subst' => EventKind.substitution,
        _ => EventKind.other,
      },
      detail: detail,
      player: json['player'] as String?,
      assist: json['assist'] as String?,
    );
  }
}

class Match {
  const Match({
    required this.id,
    required this.league,
    required this.home,
    required this.away,
    required this.kickoff,
    required this.status,
    required this.phase,
    this.minute,
    this.extraMinute,
    this.score,
    this.halftime,
    required this.picks,
    this.events = const [],
  });
  final int id;
  final League league;
  final Team home;
  final Team away;
  final DateTime kickoff;
  final String status;
  final Phase phase;
  final int? minute;
  final int? extraMinute;
  final Score? score;
  final Score? halftime;

  /// Only the kinds of prediction that were published for this match.
  final Map<Section, Pick> picks;
  final List<MatchEvent> events;

  bool get isLive => phase == Phase.live;

  String get clock {
    if (status == 'HT') return 'HT';
    return extraMinute == null ? "${minute ?? 0}'" : "$minute+$extraMinute'";
  }

  factory Match.fromJson(Map<String, dynamic> json) {
    final league = json['league'] as Map<String, dynamic>;
    final home = Team.fromJson(Map<String, dynamic>.from(json['home'] as Map));
    final away = Team.fromJson(Map<String, dynamic>.from(json['away'] as Map));
    return Match(
      id: json['id'] as int,
      league: League(
        id: league['id'] as int? ?? 0,
        name: league['name'] as String,
        country: league['country'] as String?,
        logo: league['logo'] as String?,
      ),
      home: home,
      away: away,
      kickoff: DateTime.parse(json['kickoff'] as String).toLocal(),
      status: json['status'] as String,
      phase: switch (json['phase']) {
        'live' => Phase.live,
        'finished' => Phase.finished,
        'called_off' => Phase.calledOff,
        _ => Phase.upcoming,
      },
      minute: json['minute'] as int?,
      extraMinute: json['extraMinute'] as int?,
      score: Score.parse(json['score']),
      halftime: Score.parse(json['halftime']),
      picks: _picks(Map<String, dynamic>.from(json['prediction'] as Map), home, away),
      events: [
        for (final e in json['events'] as List? ?? [])
          MatchEvent.fromJson(Map<String, dynamic>.from(e as Map)),
      ],
    );
  }

  static Map<Section, Pick> _picks(Map<String, dynamic> json, Team home, Team away) {
    Outcome outcome(dynamic pick) => switch (pick['result']) {
      'correct' => Outcome.correct,
      'wrong' => Outcome.wrong,
      'void' => Outcome.calledOff,
      _ => Outcome.pending,
    };
    Pick? pick(dynamic json) {
      if (json == null) return null;
      final value = json['pick'] as String;
      final line = json['line'] as num?;
      final odds = json['odds'] as num?;
      return Pick(
        line == null ? value : '${value == 'over' ? 'Over' : 'Under'} $line',
        outcome(json),
        meaning: switch (value) {
          '1' => '${home.name} to win',
          '2' => '${away.name} to win',
          'X' => 'Draw',
          _ => null,
        },
        odds: odds?.toStringAsFixed(2),
      );
    }

    return {
      for (final section in Section.values) section: ?pick(json[section.name]),
    };
  }
}

class Goal {
  const Goal({
    required this.matchId,
    required this.home,
    required this.away,
    required this.score,
    required this.minute,
    required this.isHome,
    this.player,
    required this.at,
  });
  final int matchId;
  final String home;
  final String away;
  final Score score;
  final int? minute;
  final bool isHome;
  final String? player;
  final DateTime at;

  String get scoreline => '$home $score $away';
  String get scorer => "${player ?? (isHome ? home : away)} scored${minute == null ? '' : " at $minute'"}";

  factory Goal.fromJson(Map<String, dynamic> json) => Goal(
    matchId: json['matchId'] as int,
    home: json['home'] as String,
    away: json['away'] as String,
    score: Score.parse(json['score'])!,
    minute: json['minute'] as int?,
    isHome: json['side'] == 'home',
    player: json['player'] as String?,
    // Goals pushed live have no time: they happened now.
    at: json['at'] == null ? DateTime.now() : DateTime.parse(json['at'] as String).toLocal(),
  );
}

class Accuracy {
  const Accuracy(this.correct, this.wrong, this.percent);
  final int correct;
  final int wrong;
  final int? percent;
}
