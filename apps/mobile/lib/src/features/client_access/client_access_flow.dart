import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../api/app_session.dart';
import 'account_brand_banner.dart';
import 'access_methods.dart';
import '../../api/social_identity.dart';

enum _Step { methods, credentials, verification }

class ClientAccessFlow extends StatefulWidget {
  const ClientAccessFlow({
    super.key,
    required this.session,
    required this.onConfirmed,
    this.acquireIdentity,
  });
  final Future<String?> Function(String connection)? acquireIdentity;
  final AppSession session;
  final VoidCallback onConfirmed;
  @override
  State<ClientAccessFlow> createState() => _ClientAccessFlowState();
}

class _ClientAccessFlowState extends State<ClientAccessFlow> {
  final email = TextEditingController();
  final password = TextEditingController();
  final phone = TextEditingController();
  final code = TextEditingController();
  var step = _Step.methods;
  SocialMethod? socialMethod;
  String? socialToken;
  var hidePassword = true;
  var register = false;
  var provider = false;
  var busy = false;
  String? challengeId, error;

  @override
  void dispose() {
    for (final c in [email, password, phone, code]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> startSocial(SocialMethod method) async {
    if (busy) return;
    if (widget.acquireIdentity == null && !socialLoginConfigured) {
      setState(
        () => error =
            'El ingreso con ${method.label} todavía no está habilitado. Podés continuar con tu correo en «Otro método».',
      );
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final token = await (widget.acquireIdentity ?? acquireSocialIdToken)(
        method.connection,
      );
      if (!mounted || token == null) return;
      final id = await widget.session.socialChallenge(token);
      if (!mounted) return;
      if (id == null) {
        setState(() => busy = false);
        await chooseAccount(method: method, token: token);
      } else {
        setState(() {
          socialMethod = method;
          socialToken = token;
          register = false;
          challengeId = id;
          code.clear();
          step = _Step.verification;
        });
      }
    } on DioException catch (exception) {
      if (mounted) {
        setState(
          () => error = exception.response?.statusCode == 401
              ? 'No pudimos iniciar sesión con esa cuenta. Usá el correo de tu cuenta activa en ServiPronto.'
              : 'No pudimos pedir el código. Volvé a intentar.',
        );
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => error =
              'No pudimos completar el ingreso con ${method.label}. Volvé a intentar.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> submit({bool resend = false}) async {
    if (busy) return;
    final verifying = step == _Step.verification && !resend;
    String? invalid;
    final byPhone =
        !register &&
        RegExp(
          r'^\+[1-9]\d{7,14}$',
        ).hasMatch(email.text.trim().replaceAll(RegExp(r'[\s()-]'), ''));
    if (socialMethod == null &&
        step == _Step.credentials &&
        !byPhone &&
        !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email.text.trim())) {
      invalid = register
          ? 'Revisá tu correo.'
          : 'Ingresá tu correo o tu celular con el código de país.';
    } else if (socialMethod == null &&
        step == _Step.credentials &&
        (password.text.length < 12 || password.text.length > 128)) {
      invalid = 'La contraseña debe tener entre 12 y 128 caracteres.';
    } else if (step == _Step.credentials &&
        register &&
        !RegExp(r'^\+[1-9]\d{7,14}$').hasMatch(phone.text.trim())) {
      invalid = 'Incluí el código de país, por ejemplo +5492494000000.';
    } else if (verifying && !RegExp(r'^\d{6}$').hasMatch(code.text)) {
      invalid = 'Ingresá los seis dígitos.';
    }
    if (invalid != null) {
      setState(() => error = invalid);
      return;
    }
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (verifying) {
        await widget.session.verify(
          register: register,
          id: challengeId!,
          code: code.text,
        );
        if (mounted) widget.onConfirmed();
      } else {
        final id = socialToken != null
            ? await widget.session.socialChallenge(
                socialToken!,
                phone: register ? phone.text.trim() : null,
                provider: provider,
              )
            : await widget.session.challenge(
                register: register,
                email: email.text,
                password: password.text,
                phone: phone.text,
                provider: provider,
                loginByPhone: byPhone,
              );
        if (!mounted) return;
        if (id == null) throw const FormatException('Falta el desafío');
        setState(() {
          challengeId = id;
          code.clear();
          step = _Step.verification;
        });
      }
    } on DioException catch (e) {
      if (!mounted) return;
      if (!verifying && socialMethod != null && e.response?.statusCode == 401) {
        setState(() {
          step = _Step.methods;
          socialToken = null;
          socialMethod = null;
          register = false;
          provider = false;
          challengeId = null;
          error = 'Volvé a elegir tu cuenta para renovar la autorización.';
        });
        return;
      }
      setState(
        () => error = switch (e.response?.statusCode) {
          401 =>
            verifying
                ? 'Código inválido o vencido. Podés pedir otro.'
                : 'Revisá tu correo y contraseña.',
          400 => 'Revisá los datos ingresados.',
          409 => 'No se pudo crear la cuenta con esos datos.',
          429 => 'Esperá un momento antes de volver a intentar.',
          503 => 'La verificación no está disponible ahora.',
          _ => 'No pudimos conectar con ServiPronto. Volvé a intentar.',
        },
      );
    } on FormatException {
      if (mounted) {
        setState(
          () => error = 'No pudimos validar la respuesta de ServiPronto.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> chooseAccount({SocialMethod? method, String? token}) async {
    final professional = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      builder: (context) => SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Crear cuenta', style: Theme.of(context).textTheme.titleLarge),
            ListTile(
              leading: const Icon(Icons.home_outlined),
              title: const Text('Crear cuenta de cliente'),
              onTap: () => Navigator.pop(context, false),
            ),
            ListTile(
              leading: const Icon(Icons.handyman_outlined),
              title: const Text('Ofrecer mis servicios'),
              onTap: () => Navigator.pop(context, true),
            ),
          ],
        ),
      ),
    );
    if (mounted && professional != null) {
      setState(() {
        register = true;
        socialMethod = method;
        socialToken = token;
        step = _Step.credentials;
        provider = professional;
        password.clear();
        hidePassword = true;
        error = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final verifying = step == _Step.verification;
    final professional = register && provider;
    final form = AutofillGroup(
      child: ListView(
        shrinkWrap: true,
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 12),
        children: [
          Row(
            children: [
              IconButton(
                tooltip: 'Volver',
                icon: const Icon(Icons.arrow_back_rounded),
                onPressed: busy
                    ? null
                    : () => setState(() {
                        if (verifying && (socialMethod == null || register)) {
                          step = _Step.credentials;
                        } else {
                          step = register && socialMethod == null
                              ? _Step.credentials
                              : _Step.methods;
                          register = false;
                          provider = false;
                          socialMethod = null;
                          socialToken = null;
                          password.clear();
                        }
                        challengeId = null;
                        code.clear();
                        error = null;
                        hidePassword = true;
                      }),
              ),
              if (!professional)
                Expanded(
                  child: Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: 'Servi',
                          style: TextStyle(color: theme.colorScheme.primary),
                        ),
                        TextSpan(
                          text: 'Pronto',
                          style: TextStyle(color: theme.colorScheme.secondary),
                        ),
                      ],
                    ),
                    semanticsLabel: 'ServiPronto',
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              if (professional) const Expanded(child: AccountBrandBanner()),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            verifying
                ? 'Confirmá tu teléfono'
                : register
                ? (provider
                      ? 'Creá tu cuenta profesional'
                      : 'Creá tu cuenta de cliente')
                : 'Iniciá sesión',
            style: theme.textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          if (!verifying) ...[
            if (socialMethod == null) ...[
              TextField(
                key: const ValueKey('email'),
                controller: email,
                enabled: !busy,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                textInputAction: TextInputAction.next,
                autofillHints: const [
                  AutofillHints.username,
                  AutofillHints.email,
                ],
                decoration: InputDecoration(
                  labelText: register
                      ? 'Correo electrónico'
                      : 'Correo o celular',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                key: const ValueKey('password'),
                controller: password,
                enabled: !busy,
                obscureText: hidePassword,
                autocorrect: false,
                textInputAction: register
                    ? TextInputAction.next
                    : TextInputAction.done,
                onSubmitted: register ? null : (_) => submit(),
                autofillHints: [
                  register ? AutofillHints.newPassword : AutofillHints.password,
                ],
                decoration: InputDecoration(
                  labelText: 'Contraseña',
                  helperText: register ? 'Entre 12 y 128 caracteres' : null,
                  suffixIcon: IconButton(
                    tooltip: hidePassword
                        ? 'Mostrar contraseña'
                        : 'Ocultar contraseña',
                    icon: Icon(
                      hidePassword
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                    onPressed: () =>
                        setState(() => hidePassword = !hidePassword),
                  ),
                ),
              ),
            ],
            if (register) ...[
              const SizedBox(height: 10),
              TextField(
                key: const ValueKey('phone'),
                controller: phone,
                enabled: !busy,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumber],
                onSubmitted: (_) => submit(),
                decoration: const InputDecoration(
                  labelText: 'Teléfono',
                  hintText: '+5492494000000',
                ),
              ),
            ],
          ] else
            TextField(
              key: const ValueKey('code'),
              controller: code,
              enabled: !busy,
              keyboardType: TextInputType.number,
              maxLength: 6,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              onSubmitted: (_) => submit(),
              autofillHints: const [AutofillHints.oneTimeCode],
              decoration: const InputDecoration(labelText: 'Código temporal'),
            ),
          if (error != null)
            Semantics(
              liveRegion: true,
              child: Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  error!,
                  style: TextStyle(color: theme.colorScheme.error),
                ),
              ),
            ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: busy ? null : submit,
            child: Text(
              busy
                  ? 'Esperá un momento…'
                  : verifying
                  ? 'Confirmar código'
                  : 'Pedir código',
            ),
          ),
          if (verifying)
            TextButton(
              onPressed: busy ? null : () => submit(resend: true),
              child: const Text('Pedir otro código'),
            )
          else if (!register)
            TextButton(
              onPressed: busy ? null : () => chooseAccount(),
              child: const Text('Crear cuenta'),
            ),
        ],
      ),
    );
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, bounds) {
            final showArt =
                !professional &&
                MediaQuery.viewInsetsOf(context).bottom == 0 &&
                bounds.maxHeight >= 480;
            return Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 600),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (showArt)
                      Expanded(
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            Image.asset(
                              'assets/brand/acceso_cliente.webp',
                              fit: BoxFit.cover,
                              alignment: const Alignment(.42, .18),
                              excludeFromSemantics: true,
                            ),
                            if (step == _Step.methods)
                              Positioned(
                                top: 16,
                                left: 18,
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: const Color(0xff193951),
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 6,
                                    ),
                                    child: Text.rich(
                                      TextSpan(
                                        children: [
                                          const TextSpan(
                                            text: 'Servi',
                                            style: TextStyle(
                                              color: Colors.white,
                                            ),
                                          ),
                                          const TextSpan(
                                            text: 'Pronto',
                                            style: TextStyle(
                                              color: Color(0xffffb472),
                                            ),
                                          ),
                                        ],
                                      ),
                                      style: theme.textTheme.titleLarge
                                          ?.copyWith(
                                            fontWeight: FontWeight.w900,
                                          ),
                                    ),
                                  ),
                                ),
                              ),
                            Positioned(
                              left: 0,
                              right: 0,
                              bottom: -1,
                              height: 20,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  color: theme.scaffoldBackgroundColor,
                                  borderRadius: const BorderRadius.vertical(
                                    top: Radius.circular(28),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ConstrainedBox(
                      constraints: BoxConstraints(
                        maxHeight: bounds.maxHeight * (showArt ? .85 : 1),
                      ),
                      child: step == _Step.methods
                          ? AccessMethods(
                              busy: busy,
                              error: error,
                              onSocial: startSocial,
                              onOther: () => setState(() {
                                step = _Step.credentials;
                                error = null;
                              }),
                            )
                          : form,
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
