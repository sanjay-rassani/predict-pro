import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';

/// The whistle played when a goal is scored.
class GoalSound {
  AudioPlayer? _player;

  Future<void> play() async {
    try {
      final player = _player ??= AudioPlayer();
      // Plays over the user's music instead of stopping it.
      await player.setAudioContext(
        AudioContextConfig(focus: AudioContextConfigFocus.mixWithOthers).build(),
      );
      await player.stop();
      await player.play(AssetSource('goal.mp3'));
    } catch (e) {
      // Browsers block sound until the first tap. The pop-up still shows.
      debugPrint('Goal sound not played: $e');
    }
  }

  void dispose() => _player?.dispose();
}
