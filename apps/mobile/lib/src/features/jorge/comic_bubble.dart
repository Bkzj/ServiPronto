import 'package:flutter/material.dart';

class ComicBubble extends StatelessWidget {
  const ComicBubble({
    super.key,
    required this.child,
    this.client = false,
    this.centerTail = false,
    this.error = false,
  });
  final Widget child;
  final bool client, centerTail, error;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;
    final ink = dark ? const Color(0xffdae8f3) : const Color(0xff183951);
    final fill = error
        ? theme.colorScheme.errorContainer
        : client
        ? (dark ? const Color(0xff263e53) : const Color(0xffe6f1fa))
        : (dark ? const Color(0xff483727) : const Color(0xffffefd9));
    return Align(
      alignment: client ? Alignment.centerRight : Alignment.centerLeft,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        curve: Curves.easeOutCubic,
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 360),
        builder: (_, t, content) => Transform.translate(
          offset: Offset(0, (1 - t) * 18),
          child: content,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: EdgeInsets.only(
                left: client ? 36 : 18,
                right: client ? 0 : 12,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 390),
                child: CustomPaint(
                  painter: _Balloon(fill, ink, client, centered: centerTail),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(18, 14, 18, 28),
                    child: DefaultTextStyle(
                      style: theme.textTheme.bodyLarge!.copyWith(
                        color: error ? theme.colorScheme.onErrorContainer : ink,
                        fontFamily: 'PatrickHand',
                        fontSize: 21,
                        letterSpacing: 0,
                        fontWeight: FontWeight.w400,
                        height: 1.35,
                      ),
                      child: child,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Balloon extends CustomPainter {
  const _Balloon(this.fill, this.ink, this.client, {required this.centered});
  final Color fill, ink;
  final bool client, centered;
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height - 13;
    canvas.save();
    if (client) {
      canvas.translate(w, 0);
      canvas.scale(-1, 1);
    }
    final tail = centered ? w * .48 : 16.0;
    final path = Path()
      ..moveTo(17, 1)
      ..lineTo(w - 17, 1)
      ..quadraticBezierTo(w - 1, 1, w - 1, 17)
      ..lineTo(w - 1, h - 16)
      ..quadraticBezierTo(w - 1, h, w - 17, h)
      ..lineTo(tail + 27, h)
      ..lineTo(tail, h + 12)
      ..lineTo(tail + 9, h)
      ..lineTo(17, h)
      ..quadraticBezierTo(1, h, 1, h - 16)
      ..lineTo(1, 17)
      ..quadraticBezierTo(1, 1, 17, 1)
      ..close();
    canvas.drawPath(path, Paint()..color = fill);
    canvas.drawPath(
      path,
      Paint()
        ..color = ink
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.8
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Balloon old) =>
      fill != old.fill ||
      ink != old.ink ||
      client != old.client ||
      centered != old.centered;
}

class ComicPaper extends CustomPainter {
  const ComicPaper(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final pen = Paint()..color = color;
    for (double y = 5; y < size.height; y += 10) {
      for (double x = 5; x < size.width; x += 10) {
        canvas.drawCircle(Offset(x, y), .8, pen);
      }
    }
  }

  @override
  bool shouldRepaint(ComicPaper old) => old.color != color;
}
