import { BadRequestException } from '@nestjs/common';
import { isISO8601 } from 'class-validator';
import type { CreateServiceRequestDto } from './service-request.dto.js';

export function validateRequest(input: CreateServiceRequestDto, categorySlug: string, hasSavedAddress = false) {
  if (categorySlug === 'clases-particulares' && input.timing !== 'SCHEDULED') throw new BadRequestException('Las clases deben programarse');
  if (input.modality === 'ONLINE' && categorySlug !== 'clases-particulares') throw new BadRequestException('Modalidad no disponible');
  if (input.modality === 'ONLINE' && (input.address || input.arrivalInstructions)) throw new BadRequestException('La modalidad online no utiliza domicilio');
  if (input.modality === 'AT_HOME' && !input.address && !hasSavedAddress) throw new BadRequestException('Ingresá la dirección');
  if (!!input.recipientName !== !!input.recipientContact) throw new BadRequestException('Completá nombre y contacto de quien recibe');
  const hasSchedule = !!input.scheduledStart || !!input.scheduledEnd || !!input.timeZone;
  if (input.timing === 'URGENT' && hasSchedule) throw new BadRequestException('Una solicitud urgente no usa horario programado');
  if (input.timing === 'SCHEDULED') {
    if (!input.scheduledStart || !input.scheduledEnd || !input.timeZone || !isISO8601(input.scheduledStart, { strict: true, strictSeparator: true }) || !isISO8601(input.scheduledEnd, { strict: true, strictSeparator: true }) || !/(Z|[+-]\d{2}:\d{2})$/.test(input.scheduledStart) || !/(Z|[+-]\d{2}:\d{2})$/.test(input.scheduledEnd)) throw new BadRequestException('Ingresá una franja con zona horaria');
    const start = new Date(input.scheduledStart), end = new Date(input.scheduledEnd);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start <= new Date() || end <= start) throw new BadRequestException('La franja horaria no es válida');
    try { new Intl.DateTimeFormat('es-AR', { timeZone: input.timeZone }); } catch { throw new BadRequestException('Zona horaria inválida'); }
  }
  return input;
}
