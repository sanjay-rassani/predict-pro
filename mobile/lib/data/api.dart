import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config.dart';
import 'models.dart';

class ApiException implements Exception {
  const ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}

class Api {
  Api({http.Client? client}) : _client = client ?? http.Client();
  final http.Client _client;

  Future<dynamic> _get(String path, [Map<String, String>? query]) async {
    final uri = Uri.parse('$apiBaseUrl$path').replace(queryParameters: query);
    final http.Response res;
    try {
      // Free hosting can take a minute to wake up. Being offline still fails at once.
      res = await _client.get(uri).timeout(const Duration(seconds: 80));
    } on Exception {
      throw const ApiException('No connection. Check your internet and try again.');
    }
    if (res.statusCode == 404) throw const ApiException('This match is no longer available.');
    if (res.statusCode != 200) throw const ApiException('Something went wrong. Please try again.');
    return (jsonDecode(res.body) as Map<String, dynamic>)['data'];
  }

  Future<List<Match>> matches(DateTime from, DateTime to) async {
    final data = await _get('/feed/matches', {
      'from': from.toUtc().toIso8601String(),
      'to': to.toUtc().toIso8601String(),
    });
    return [for (final m in data as List) Match.fromJson(m as Map<String, dynamic>)];
  }

  Future<Match> match(int id) async =>
      Match.fromJson(await _get('/feed/matches/$id') as Map<String, dynamic>);

  Future<List<Goal>> goals() async => [
    for (final g in await _get('/feed/goals') as List) Goal.fromJson(g as Map<String, dynamic>),
  ];

  Future<Map<Section, Accuracy>> accuracy() async {
    final all = await _get('/feed/accuracy') as Map<String, dynamic>;
    Accuracy parse(dynamic a) =>
        Accuracy(a['correct'] as int, a['wrong'] as int, a['percent'] as int?);
    return {for (final s in Section.values) s: parse(all[s.name])};
  }
}
