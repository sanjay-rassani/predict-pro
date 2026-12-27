import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:predict_pro/data/api.dart';
import 'package:predict_pro/data/feed_store.dart';
import 'package:predict_pro/data/models.dart';
import 'package:predict_pro/main.dart';
import 'package:predict_pro/screens/home_screen.dart';
import 'package:provider/provider.dart';

Map<String, dynamic> matchJson(
  int id, {
  String phase = 'upcoming',
  String status = 'NS',
  Map<String, int>? score,
  String result = 'pending',
  Duration offset = const Duration(minutes: 1),
  List<Map<String, dynamic>> events = const [],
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
  'prediction': {'home': 2, 'away': 1, 'published': true, 'result': result},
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
  Future<Accuracy> accuracy() async => const Accuracy(2, 1, 67);
}

void main() {
  late FakeApi api;
  late FeedStore store;

  setUp(() {
    api = FakeApi();
    store = FeedStore(api: api);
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
    expect(find.text('2 - 1'), findsNWidgets(2));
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
