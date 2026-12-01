import { Body, Controller, Header, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AppAuthService } from './app-auth.service.js';
import { SocialRegistrationDto, PhoneLoginDto, SocialLoginDto, AppChallengeResponseDto, AppErrorResponseDto, AppLoginDto, AppRegistrationDto, AppSessionResponseDto, AppVerificationDto } from './app-auth.dto.js';

import { SocialIdentityVerifier } from './social-identity.verifier.js';

@ApiTags('app-auth')
@Controller('app-auth')
export class AppAuthController {
  constructor(private readonly auth: AppAuthService, private readonly social: SocialIdentityVerifier) {}

  @Post('social-login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Valida la identidad social y solicita el código al teléfono registrado' })
  @ApiOkResponse({ description: 'Desafío telefónico o alta social requerida para el correo verificado' })
  async socialLogin(@Body() input: SocialLoginDto) {
    const email = await this.social.verifiedEmail(input.idToken);
    return this.auth.beginSocialSession(email);
  }

  @Post('social-register')
  @Header('Cache-Control', 'no-store')
  @ApiCreatedResponse({ type: AppChallengeResponseDto })
  async registerSocial(@Body() input: SocialRegistrationDto) {
    const email = await this.social.verifiedEmail(input.idToken);
    return this.auth.beginSocialRegistration(email, input.phone, input.accountType);
  }

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Inicia un registro o reenvía su código pendiente',
    description: 'Si el mismo correo y teléfono ya tienen un registro pendiente, se envía un código nuevo y se conserva la contraseña original. El segundo intento no cambia la contraseña. Texto sugerido para la app: "Te enviamos un código. Si ya habías empezado el registro, seguí usando tu contraseña original".',
  })
  @ApiCreatedResponse({ description: 'Desafío creado; si el registro estaba pendiente, se reenvía el código y se conserva la contraseña original', type: AppChallengeResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos', type: AppErrorResponseDto })
  @ApiConflictResponse({ description: 'No se puede iniciar el registro', type: AppErrorResponseDto })
  register(@Body() input: AppRegistrationDto) {
    return this.auth.beginRegistration(input);
  }

  @Post('verify-registration')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Sesión de aplicación creada', type: AppSessionResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos', type: AppErrorResponseDto })
  @ApiUnauthorizedResponse({ description: 'Código inválido o vencido', type: AppErrorResponseDto })
  verifyRegistration(@Body() input: AppVerificationDto) {
    return this.auth.verifyRegistration(input.challengeId, input.code);
  }

  @Post('login-phone')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AppChallengeResponseDto })
  loginByPhone(@Body() input: PhoneLoginDto) {
    return this.auth.beginSession(input.phone, input.password, true);
  }

  @Post('login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Desafío telefónico creado', type: AppChallengeResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos', type: AppErrorResponseDto })
  @ApiUnauthorizedResponse({ description: 'Credenciales inválidas', type: AppErrorResponseDto })
  login(@Body() input: AppLoginDto) {
    return this.auth.beginSession(input.email, input.password);
  }

  @Post('verify-login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Sesión de aplicación creada', type: AppSessionResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos', type: AppErrorResponseDto })
  @ApiUnauthorizedResponse({ description: 'Código inválido o vencido', type: AppErrorResponseDto })
  verifyLogin(@Body() input: AppVerificationDto) {
    return this.auth.verifySession(input.challengeId, input.code);
  }
}
