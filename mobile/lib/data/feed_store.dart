import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../config.dart';
import 'api.dart';
import 'goal_sound.dart';
import 'models.dart';

/// Holds everything the app shows and keeps it live.
class FeedStore extends ChangeNotifier {
  FeedStore({Api? api, GoalSound? sound}) : api = api ?? Api(), sound = sound ?? GoalSound();

  static const _daysBack = 14;
  static const _daysAhead = 14;
  static const _alertsKey = 'goal_alerts';

  final Api api;
  final GoalSound sound;
  final _goalEvents = StreamController<Goal>.broadcast();
  io.Socket? _socket;
  Timer? _timer;

  List<Match> matches = [];
  List<Goal> goals = [];
  Map<Section, Accuracy> accuracy = {};
  String? error;
  bool loading = true;
  Section _section = Section.winner;
  bool _sectionChosen = false;
  bool _alertsOn = true;

  /// Goals as they happen, for the pop-up alert.
  Stream<Goal> get newGoals => _goalEvents.stream;

  Section get section => _section;

  /// Whether a goal shows a pop-up and plays a sound.
  bool get alertsOn => _alertsOn;

  Future<void> loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    _alertsOn = prefs.getBool(_alertsKey) ?? true;
    notifyListeners();
  }

  Future<void> setAlerts(bool on) async {
    _alertsOn = on;
    notifyListeners();
    // Lets the user hear what a goal sounds like.
    if (on) sound.play();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_alertsKey, on);
  }

  void choose(Section section) {
    _section = section;
    _sectionChosen = true;
    notifyListeners();
  }

  /// Matches that have a prediction in the chosen section.
  List<Match> get sectionMatches =>
      matches.where((m) => m.picks.containsKey(_section)).toList();

  List<Match> get live => sectionMatches.where((m) => m.isLive).toList();

  void start() {
    loadSettings();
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
      // Open on a section that has something in it, until the user picks one.
      if (!_sectionChosen && matches.isNotEmpty) {
        _sectionChosen = true;
        _section = Section.values.firstWhere(
          (s) => matches.any((m) => m.picks.containsKey(s) && m.phase != Phase.finished),
          orElse: () => Section.values.firstWhere(
            (s) => matches.any((m) => m.picks.containsKey(s)),
            orElse: () => Section.winner,
          ),
        );
      }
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
    if (_alertsOn) {
      _goalEvents.add(goal);
      sound.play();
    }
    notifyListeners();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _socket?.dispose();
    _goalEvents.close();
    sound.dispose();
    super.dispose();
  }
}
