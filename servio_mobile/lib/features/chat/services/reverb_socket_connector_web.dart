import 'dart:async';
import 'dart:js_interop';

import 'reverb_transport.dart';

@JS('WebSocket')
extension type _JsWebSocket._(JSObject _) implements JSObject {
  external factory _JsWebSocket(String url);

  external int get readyState;
  external void send(String data);
  external void close([int? code, String? reason]);

  external set onopen(JSFunction? callback);
  external set onmessage(JSFunction? callback);
  external set onerror(JSFunction? callback);
  external set onclose(JSFunction? callback);
}

extension type _JsMessageEvent._(JSObject _) implements JSObject {
  external JSAny? get data;
}

class _WebReverbTransport implements ReverbTransport {
  _WebReverbTransport(this._socket, this._controller);

  final _JsWebSocket _socket;
  final StreamController<String> _controller;
  bool _closed = false;

  @override
  Stream<String> get stream => _controller.stream;

  @override
  void send(String data) {
    if (_closed || _socket.readyState != 1) {
      return;
    }
    _socket.send(data);
  }

  @override
  Future<void> close() async {
    if (_closed) return;
    _closed = true;
    _socket.onopen = null;
    _socket.onmessage = null;
    _socket.onerror = null;
    _socket.onclose = null;
    if (_socket.readyState == 0 || _socket.readyState == 1) {
      _socket.close(1000, 'client_closed');
    }
    if (!_controller.isClosed) {
      await _controller.close();
    }
  }
}

/// Connects to Laravel Reverb over native browser WebSockets (`wss://` / `ws://`).
Future<ReverbTransport?> connectReverbPlatformSocket(Uri uri) async {
  final controller = StreamController<String>.broadcast();
  final completer = Completer<ReverbTransport?>();
  late final _JsWebSocket socket;

  try {
    socket = _JsWebSocket(uri.toString());
  } catch (_) {
    await controller.close();
    return null;
  }

  final transport = _WebReverbTransport(socket, controller);
  Timer? timeoutTimer;

  void finishFailure() {
    timeoutTimer?.cancel();
    if (!completer.isCompleted) {
      completer.complete(null);
    }
    if (!controller.isClosed) {
      unawaited(controller.close());
    }
  }

  timeoutTimer = Timer(const Duration(seconds: 8), () {
    if (!completer.isCompleted) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState == 0 || socket.readyState == 1) {
        socket.close(1000, 'connect_timeout');
      }
      finishFailure();
    }
  });

  socket.onopen = ((JSAny? _) {
    timeoutTimer?.cancel();
    if (!completer.isCompleted) {
      completer.complete(transport);
    }
  }).toJS;

  socket.onmessage = ((_JsMessageEvent event) {
    final raw = event.data;
    if (raw != null && raw.typeofEquals('string')) {
      final text = (raw as JSString).toDart;
      if (!controller.isClosed) {
        controller.add(text);
      }
    }
  }).toJS;

  socket.onerror = ((JSAny? _) {
    if (!completer.isCompleted) {
      finishFailure();
    }
  }).toJS;

  socket.onclose = ((JSAny? _) {
    finishFailure();
  }).toJS;

  return completer.future;
}
