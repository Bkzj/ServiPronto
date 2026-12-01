import 'dart:async';

import 'package:flutter/material.dart';

class HomeSponsors extends StatefulWidget {
  const HomeSponsors({super.key});

  @override
  State<HomeSponsors> createState() => _HomeSponsorsState();
}

class _HomeSponsorsState extends State<HomeSponsors> {
  final _controller = PageController();
  var _current = 0;
  Timer? _rotation;
  bool _touching = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _scheduleRotation();
  }

  void _scheduleRotation() {
    _rotation?.cancel();
    if (_touching ||
        MediaQuery.disableAnimationsOf(context) ||
        MediaQuery.accessibleNavigationOf(context)) {
      return;
    }
    _rotation = Timer(const Duration(seconds: 6), () {
      if (_controller.hasClients &&
          !_controller.position.isScrollingNotifier.value &&
          WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed &&
          ModalRoute.of(context)?.isCurrent == true) {
        _switchAd();
      }
      _scheduleRotation();
    });
  }

  static const _ads = [
    (
      name: 'Materiales Tandil',
      logo: 'materiales_tandil',
      copy: 'Para tu obra',
      ink: Color(0xFF671F35),
      paper: Color(0xFFFFF7F5),
    ),
    (
      name: 'Aqua Sanitarios',
      logo: 'aqua_sanitarios',
      copy: 'Baño y cocina',
      ink: Color(0xFF115A9B),
      paper: Color(0xFFF0FAFF),
    ),
  ];

  @override
  void dispose() {
    _rotation?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _switchAd() {
    final next = (_current + 1) % _ads.length;
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.jumpToPage(next);
    } else {
      _controller.animateToPage(
        next,
        duration: const Duration(milliseconds: 520),
        curve: Curves.easeInOutCubic,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.textScalerOf(context);
    final largeText = scale.scale(14) >= 24;
    final textTheme = Theme.of(context).textTheme;
    return SizedBox(
      height: 92 + scale.scale(28) * 2,
      child: Listener(
        onPointerDown: (_) {
          _touching = true;
          _rotation?.cancel();
        },
        onPointerUp: (_) {
          _touching = false;
          _scheduleRotation();
        },
        onPointerCancel: (_) {
          _touching = false;
          _scheduleRotation();
        },
        child: PageView.builder(
          controller: _controller,
          onPageChanged: (index) {
            setState(() => _current = index);
            _scheduleRotation();
          },
          itemCount: _ads.length,
          itemBuilder: (context, index) {
            final ad = _ads[index];
            final logo = Image.asset(
              'assets/brands/${ad.logo}.png',
              semanticLabel: ad.name,
              fit: BoxFit.contain,
            );
            final nextButton = IconButton(
              tooltip:
                  'Ver publicidad de ${_ads[(index + 1) % _ads.length].name}',
              onPressed: _switchAd,
              color: Colors.white,
              icon: Icon(
                index == 0
                    ? Icons.arrow_forward_rounded
                    : Icons.arrow_back_rounded,
              ),
            );
            return Material(
              color: ad.paper,
              clipBehavior: Clip.antiAlias,
              shape: ContinuousRectangleBorder(
                borderRadius: BorderRadius.circular(34),
              ),
              child: largeText
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: logo,
                          ),
                        ),
                        ColoredBox(
                          color: ad.ink,
                          child: Padding(
                            padding: const EdgeInsets.fromLTRB(14, 4, 8, 4),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Publicidad',
                                    style: textTheme.labelMedium?.copyWith(
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                                nextButton,
                              ],
                            ),
                          ),
                        ),
                      ],
                    )
                  : Row(
                      children: [
                        Expanded(
                          flex: 6,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 18,
                              vertical: 12,
                            ),
                            child: logo,
                          ),
                        ),
                        Expanded(
                          flex: 5,
                          child: ColoredBox(
                            color: ad.ink,
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(14, 10, 8, 2),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Publicidad',
                                    style: textTheme.labelMedium?.copyWith(
                                      color: Colors.white,
                                    ),
                                  ),
                                  Expanded(
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: Text(
                                        ad.copy,
                                        style: textTheme.titleLarge?.copyWith(
                                          color: Colors.white,
                                          fontWeight: FontWeight.w800,
                                          height: 1.04,
                                        ),
                                      ),
                                    ),
                                  ),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Wrap(
                                          spacing: 4,
                                          children: List.generate(
                                            _ads.length,
                                            (dot) => Container(
                                              width: index == dot ? 15 : 5,
                                              height: 5,
                                              decoration: BoxDecoration(
                                                color: Colors.white.withValues(
                                                  alpha: index == dot
                                                      ? 1
                                                      : 0.46,
                                                ),
                                                borderRadius:
                                                    BorderRadius.circular(8),
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                      nextButton,
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
            );
          },
        ),
      ),
    );
  }
}
