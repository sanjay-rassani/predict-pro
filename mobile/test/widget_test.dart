import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:predict_pro/data/api.dart';
import 'package:predict_pro/data/feed_store.dart';
import 'package:predict_pro/data/goal_sound.dart';
import 'package:predict_pro/data/models.dart';
import 'package:predict_pro/main.dart';
import 'package:predict_pro/screens/home_screen.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, dynamic> matchJson(
  int id, {
  String phase = 'upcoming',
  String status = 'NS',
  Map<String, int>? score,
  String result = 'pending',
  Duration offset = const Duration(minutes: 1),
  List<Map<String, dynamic>> events = const [],
  Map<String, dynamic>? picks,
}) => {
  'id': id,
  'league': {'id': 39, 'name': 'Premier League', 'country': 'England', 'logo': null},
  'home': {'name': 'Home $id', 'logo': null},
  'away': {'name': 'Away $id', 'logo': null},
  'kickoff': DateTime.now().add(offset).toUtc().toIso8601String(),
  'status': status,
  'phase': phase,
  'minute': phase == 'live' ? 67 : null,
  'extraMinute': null,
  'score': score,
  'halftime': null,
  'prediction': {
    'published': true,
    'winner': null,
    'goals': null,
    'score': null,
    ...picks ?? {'winner': {'pick': '1', 'result': result}},
  },
  'events': events,
};

final goalEvent = {
  'minute': 23, 'extra': null, 'side': 'home', 'type': 'Goal',
  'detail': 'Normal Goal', 'shootout': false, 'player': 'Striker', 'assist': null,
};

class FakeApi extends Api {
  List<Match> list = [];
  bool offline = false;

  @override
  Future<List<Match>> matches(DateTime from, DateTime to) async {
    if (offline) throw const ApiException('No connection. Check your internet and try again.');
    return list;
  }

  @override
  Future<Match> match(int id) async => list.firstWhere((m) => m.id == id);
  @override
  Future<List<Goal>> goals() async => [];
  @override
  Future<Map<Section, Accuracy>> accuracy() async => const {
    Section.winner: Accuracy(2, 1, 67),
    Section.goals: Accuracy(1, 1, 50),
    Section.giant: Accuracy(0, 0, null),
  };
}

class FakeSound extends GoalSound {
  int played = 0;
  @override
  Future<void> play() async => played++;
}

void main() {
  late FakeApi api;
  late FakeSound sound;
  late FeedStore store;

  setUp(() {
    api = FakeApi();
    sound = FakeSound();
    SharedPreferences.setMockInitialValues({});
    store = FeedStore(api: api, sound: sound);
  });

  Future<void> show(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await store.refresh();
    await tester.pumpWidget(
      ChangeNotifierProvider.value(value: store, child: const FootballPredictionsApp()),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('shows published predictions grouped by league', (tester) async {
    api.list = [Match.fromJson(matchJson(1)), Match.fromJson(matchJson(2))];
    await show(tester);
    expect(find.textContaining('Premier League'), findsOneWidget);
    expect(find.text('Home 1'), findsOneWidget);
    expect(find.text('1'), findsNWidgets(2));
    expect(find.text('Correct Score'), findsNothing);
  });

  testWidgets('live updates change the score and show a goal alert', (tester) async {
    api.list = [
      Match.fromJson(matchJson(1, phase: 'live', status: '2H', score: {'home': 0, 'away': 0})),
    ];
    await show(tester);
    expect(find.text('0 - 0'), findsWidgets);

    store.applyMatch(
      Match.fromJson(
        matchJson(1, phase: 'live', status: '2H', score: {'home': 1, 'away': 0}, events: [goalEvent]),
      ),
    );
    store.applyGoal(
      Goal.fromJson({
        'matchId': 1, 'home': 'Home 1', 'away': 'Away 1', 'score': {'home': 1, 'away': 0},
        'minute': 67, 'side': 'home', 'player': 'Striker',
      }),
    );
    await tester.pumpAndSettle();
    expect(find.text('1 - 0'), findsWidgets);
    expect(find.textContaining('GOAL!'), findsWidgets);
    expect(sound.played, 1);
    expect(find.byType(SnackBar), findsOneWidget);

    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(find.byType(SnackBar), findsNothing);
  });

  testWidgets('goal notifications can be turned off and stay off', (tester) async {
    await show(tester);
    await tester.tap(find.text('Alerts'));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(Switch));
    await tester.pumpAndSettle();
    expect(find.text('Off'), findsOneWidget);

    store.applyGoal(
      Goal.fromJson({
        'matchId': 1, 'home': 'Home 1', 'away': 'Away 1', 'score': {'home': 1, 'away': 0},
        'minute': 67, 'side': 'home', 'player': 'Striker',
      }),
    );
    await tester.pumpAndSettle();
    expect(find.byType(SnackBar), findsNothing);
    expect(sound.played, 0);
    // The goal is still listed.
    expect(find.textContaining('Goal!'), findsOneWidget);

    final reopened = FeedStore(api: api, sound: sound);
    await reopened.loadSettings();
    expect(reopened.alertsOn, isFalse);
  });

  testWidgets('match details list the events', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, phase: 'live', status: '2H', score: {'home': 1, 'away': 0}, events: [goalEvent]),
      ),
    ];
    await show(tester);
    await tester.tap(find.text('Live Tracker'));
    await tester.pumpAndSettle();
    expect(find.text('Match events'), findsOneWidget);
    expect(find.text('Striker'), findsOneWidget);
  });

  testWidgets('results show accuracy and Correct / Wrong', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, phase: 'finished', status: 'FT', score: {'home': 2, 'away': 1}, result: 'correct'),
      ),
    ];
    await show(tester);
    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('67%'), findsOneWidget);
    expect(find.text('Correct'), findsNWidgets(2));
  });

  testWidgets('each section shows only its own predictions', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, picks: {
          'goals': {'pick': 'over', 'line': 3.5, 'result': 'pending'},
        }),
      ),
      Match.fromJson(matchJson(2)),
    ];
    await show(tester);
    expect(find.text('Home 1'), findsNothing);
    expect(find.text('Home 2'), findsOneWidget);
    expect(find.text('1'), findsOneWidget);

    await tester.tap(find.text('Over / Under'));
    await tester.pumpAndSettle();
    expect(find.text('Over 3.5'), findsOneWidget);
    expect(find.text('Home 2'), findsNothing);

    // A refresh keeps the section the user chose.
    api.list = [api.list.last];
    await store.refresh();
    await tester.pumpAndSettle();
    expect(store.section, Section.goals);
    expect(find.textContaining('No matches here yet'), findsOneWidget);
  });

  testWidgets('Giant Killing shows the pick with its odds', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, picks: {
          'giant': {'pick': '2', 'line': null, 'odds': 4.5, 'result': 'pending'},
        }),
      ),
      Match.fromJson(
        matchJson(2, picks: {
          'giant': {'pick': 'under', 'line': 3, 'odds': null, 'result': 'pending'},
        }),
      ),
    ];
    await show(tester);
    // Opens on the only section that has something in it.
    expect(store.section, Section.giant);
    expect(find.text('4.50'), findsOneWidget);
    expect(find.text('Under 3'), findsOneWidget);
    await tester.tap(find.text('Home 1'));
    await tester.pumpAndSettle();
    expect(find.text('Away 1 to win · Odds 4.50'), findsOneWidget);
  });

  testWidgets('match details show every prediction with its own result', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, phase: 'finished', status: 'FT', score: {'home': 2, 'away': 0}, picks: {
          'winner': {'pick': '1', 'result': 'correct'},
          'goals': {'pick': 'over', 'line': 3.5, 'result': 'wrong'},
        }),
      ),
    ];
    await show(tester);
    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('67%'), findsOneWidget);
    await tester.tap(find.text('Home 1'));
    await tester.pumpAndSettle();
    expect(find.text('Home 1 to win · Correct'), findsOneWidget);
    expect(find.text('Over 3.5'), findsOneWidget);
    expect(find.text('Wrong'), findsOneWidget);
  });

  testWidgets('opens normally when only an old exact score is published', (tester) async {
    api.list = [
      Match.fromJson(
        matchJson(1, picks: {'score': {'home': 2, 'away': 1, 'result': 'pending'}}),
      ),
    ];
    await show(tester);
    expect(store.section, Section.winner);
    expect(find.textContaining('No matches here yet'), findsOneWidget);
  });

  testWidgets('offers a retry when offline', (tester) async {
    api.offline = true;
    await show(tester);
    expect(find.textContaining('No connection'), findsOneWidget);
    api
      ..offline = false
      ..list = [Match.fromJson(matchJson(1))];
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text('Home 1'), findsOneWidget);
  });

  test('filters by tab and by chosen day', () {
    final now = DateTime.now();
    final list = [
      Match.fromJson(matchJson(1, phase: 'finished', status: 'FT', score: {'home': 1, 'away': 1}, offset: const Duration(days: -2))),
      Match.fromJson(matchJson(2, phase: 'live', status: '1H', score: {'home': 0, 'away': 0}, offset: Duration.zero)),
      Match.fromJson(matchJson(3, offset: const Duration(days: 2))),
    ];
    List<int> ids(HomeFilter f, [DateTime? day]) =>
        filterMatches(list, f, day, now).map((m) => m.id).toList();
    expect(ids(HomeFilter.all), [2, 3]);
    expect(ids(HomeFilter.live), [2]);
    expect(ids(HomeFilter.upcoming), [3]);
    expect(ids(HomeFilter.finished), [1]);
    expect(ids(HomeFilter.all, now.subtract(const Duration(days: 2))), [1]);
  });
}
