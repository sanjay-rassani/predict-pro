import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../config.dart';
import 'api.dart';
import 'models.dart';

/// Holds everything the app shows and keeps it live.
class FeedStore extends ChangeNotifier {
  FeedStore({Api? api}) : api = api ?? Api();

  static const _daysBack = 14;
  static const _daysAhead = 14;

  final Api api;
  final _goalEvents = StreamController<Goal>.broadcast();
  io.Socket? _socket;
  Timer? _timer;

  List<Match> matches = [];
  List<Goal> goals = [];
  Accuracy? accuracy;
  String? error;
  bool loading = true;

  /// Goals as they happen, for the pop-up alert.
  Stream<Goal> get newGoals => _goalEvents.stream;

  List<Match> get live => matches.where((m) => m.isLive).toList();

  void start() {
    refresh();
    _timer = Timer.periodic(const Duration(minutes: 1), (_) => refresh());
    _socket =
        io.io(
            apiBaseUrl,
            io.OptionBuilder().setTransports(['websocket']).disableAutoConnect().build(),
          )
          // Also runs after a reconnect, to pick up anything missed.
          ..onConnect((_) => refresh())
          ..on('feed:changed', (_) => refresh())
          ..on('feed:match', (data) => applyMatch(Match.fromJson(_map(data))))
          ..on('feed:goal', (data) => applyGoal(Goal.fromJson(_map(data))))
          ..connect();
  }

  static Map<String, dynamic> _map(dynamic data) => Map<String, dynamic>.from(data as Map);

  Future<void> refresh() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    try {
      final (newMatches, newGoals, newAccuracy) = await (
        api.matches(
          today.subtract(const Duration(days: _daysBack)),
          today.add(const Duration(days: _daysAhead)),
        ),
        api.goals(),
        api.accuracy(),
      ).wait;
      matches = newMatches;
      goals = newGoals;
      accuracy = newAccuracy;
      error = null;
    } on ParallelWaitError catch (e) {
      final (a, b, c) = e.errors as (AsyncError?, AsyncError?, AsyncError?);
      error = (a ?? b ?? c)?.error.toString();
    }
    loading = false;
    notifyListeners();
  }

  void applyMatch(Match match) {
    final index = matches.indexWhere((m) => m.id == match.id);
    if (index == -1) return;
    final ended = matches[index].isLive && !match.isLive;
    matches = [...matches]..[index] = match;
    notifyListeners();
    // The accuracy numbers change when a match ends.
    if (ended) refresh();
  }

  void applyGoal(Goal goal) {
    goals = [goal, ...goals];
    _goalEvents.add(goal);
    notifyListeners();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _socket?.dispose();
    _goalEvents.close();
    super.dispose();
  }
}
