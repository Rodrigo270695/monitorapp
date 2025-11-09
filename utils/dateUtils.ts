/**
 * Utilidades para manejo de fechas en zona horaria de Perú (UTC-5)
 */

// Zona horaria de Perú
export const PERU_TIMEZONE = 'America/Lima';
export const PERU_UTC_OFFSET = -5; // UTC-5

/**
 * Convertir fecha a zona horaria de Perú
 * NOTA: JavaScript maneja fechas en UTC, pero necesitamos ajustar para mostrar correctamente
 */
const peruDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PERU_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

const peruDateOnlyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PERU_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const peruTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PERU_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

const getFormatterPart = (parts: Intl.DateTimeFormatPart[], type: string) =>
  parts.find((part) => part.type === type)?.value ?? '0';

const toPeruDateParts = (date: Date | string) => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const parts = peruDateFormatter.formatToParts(dateObj);
  return {
    year: parseInt(getFormatterPart(parts, 'year'), 10),
    month: parseInt(getFormatterPart(parts, 'month'), 10),
    day: parseInt(getFormatterPart(parts, 'day'), 10),
    hour: parseInt(getFormatterPart(parts, 'hour'), 10),
    minute: parseInt(getFormatterPart(parts, 'minute'), 10),
    second: parseInt(getFormatterPart(parts, 'second'), 10)
  };
};

const peruLocalToUtcDate = (year: number, month: number, day: number, hour = 0, minute = 0, second = 0) => {
  const localMillis = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = PERU_UTC_OFFSET * 60;
  const utcMillis = localMillis - offsetMinutes * 60 * 1000;
  return new Date(utcMillis);
};

export const toPeruTime = (date: Date | string): Date => {
  const { year, month, day, hour, minute, second } = toPeruDateParts(date);
  // Ajustar al huso horario de Perú y regresar como objeto Date en UTC
  return peruLocalToUtcDate(year, month, day, hour, minute, second);
};

/**
 * Obtener fecha actual en zona horaria de Perú
 */
export const getPeruNow = (): Date => {
  const now = new Date();
  const { year, month, day, hour, minute, second } = toPeruDateParts(now);
  return peruLocalToUtcDate(year, month, day, hour, minute, second);
};

/**
 * Obtener fecha de ayer en zona horaria de Perú
 */
export const getPeruYesterday = (): Date => {
  const peruNowParts = toPeruDateParts(getPeruNow());
  const peruMiddayToday = peruLocalToUtcDate(peruNowParts.year, peruNowParts.month, peruNowParts.day, 12, 0, 0);
  peruMiddayToday.setUTCDate(peruMiddayToday.getUTCDate() - 1);
  const { year, month, day, hour, minute, second } = toPeruDateParts(peruMiddayToday);
  return peruLocalToUtcDate(year, month, day, hour, minute, second);
};

/**
 * Obtener fecha (YYYY-MM-DD) en zona horaria de Perú
 */
export const getPeruDateString = (date: Date | string = new Date()): string => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return peruDateOnlyFormatter.format(dateObj);
};

/**
 * Obtener hora (HH:mm) en zona horaria de Perú
 */
export const getPeruTimeString = (date: Date | string): string => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return peruTimeFormatter.format(dateObj);
};

/**
 * Obtener fecha de ayer (YYYY-MM-DD) en zona horaria de Perú
 */
export const getPeruYesterdayString = (): string => {
  const peruNowParts = toPeruDateParts(getPeruNow());
  const peruMiddayToday = peruLocalToUtcDate(peruNowParts.year, peruNowParts.month, peruNowParts.day, 12, 0, 0);
  peruMiddayToday.setUTCDate(peruMiddayToday.getUTCDate() - 1);
  return peruDateOnlyFormatter.format(peruMiddayToday);
};

/**
 * Formatear fecha para mostrar "Hoy", "Ayer" o fecha específica
 */
export const formatRelativeDate = (dateString: string): string => {
  try {
    const peruNowDateStr = getPeruDateString();
    const peruDateStr = getPeruDateString(dateString);
    const peruDateObj = toPeruTime(dateString);

    const peruNowDate = new Date(`${peruNowDateStr}T00:00:00Z`);
    const peruDateOnly = new Date(`${peruDateStr}T00:00:00Z`);
    const diffTime = peruNowDate.getTime() - peruDateOnly.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Ayer';
    
    // Para otras fechas, formatear con mes y día
    return peruDateObj.toLocaleDateString('es-PE', {
      day: 'numeric',
      month: 'short',
      timeZone: PERU_TIMEZONE
    });
  } catch (error) {
    console.error('Error formateando fecha relativa:', error);
    return dateString;
  }
};

/**
 * Formatear fecha y hora en zona horaria de Perú
 */
export const formatDateTime = (dateString: string): string => {
  try {
    const date = toPeruTime(dateString);
    return date.toLocaleString('es-PE', {
      timeZone: PERU_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch (error) {
    console.error('Error formateando fecha y hora:', error);
    // Fallback
    const peruDate = toPeruTime(dateString);
    return peruDate.toLocaleString('es-PE', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: PERU_TIMEZONE
    });
  }
};

/**
 * Formatear solo hora en zona horaria de Perú
 */
export const formatTime = (dateString: string): string => {
  try {
    const date = toPeruTime(dateString);
    const peruTimeStr = date.toLocaleString('en-US', {
      timeZone: PERU_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const [timePart, ampm] = peruTimeStr.split(' ');
    const [hour, minute] = timePart.split(':');
    const ampmLower = ampm.toLowerCase();
    const ampmSpanish = ampmLower === 'am' ? 'a.m.' : 'p.m.';

    return `${hour}:${minute} ${ampmSpanish}`;
  } catch (error) {
    console.error('Error formateando hora:', error);
    // Fallback: usar toPeruTime
    const peruDate = toPeruTime(dateString);
    return peruDate.toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: PERU_TIMEZONE
    });
  }
};

/**
 * Verificar si una fecha es hoy en zona horaria de Perú
 */
export const isTodayInPeru = (dateString: string): boolean => {
  return getPeruDateString(dateString) === getPeruDateString();
};

/**
 * Verificar si una fecha es ayer en zona horaria de Perú
 */
export const isYesterdayInPeru = (dateString: string): boolean => {
  return getPeruDateString(dateString) === getPeruYesterdayString();
};

/**
 * Obtener fecha en formato ISO para Perú
 */
export const getPeruDateISO = (date: Date = new Date()): string => {
  const peruDate = toPeruTime(date);
  return peruDate.toISOString();
};

/**
 * Debug: Mostrar información de fechas para troubleshooting
 */
export const debugDate = (dateString: string, label: string = 'Fecha') => {
  const peruDate = getPeruDateString(dateString);
  const peruNow = getPeruDateString();
  const peruYesterday = getPeruYesterdayString();

  console.log(`🕐 ${label}:`, {
    original: dateString,
    peruDate,
    peruNow,
    peruYesterday,
    isToday: isTodayInPeru(dateString),
    isYesterday: isYesterdayInPeru(dateString),
    formatted: formatRelativeDate(dateString)
  });
};


