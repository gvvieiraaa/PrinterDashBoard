import { clsx, type ClassValue } from 'clsx';
import { formatDistanceToNowStrict } from 'date-fns';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatPercentage(value: number | null): string {
  if (value === null) {
    return 'N/A';
  }

  return `${value.toFixed(0)}%`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) {
    return 'N/A';
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function formatRelativeTime(value: string | Date | null | undefined): string {
  if (!value) {
    return 'N/A';
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }

  return formatDistanceToNowStrict(date, {
    addSuffix: true,
  });
}

export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '0.0h';
  }

  return `${value.toFixed(1)}h`;
}

export function formatTemperature(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return 'N/A';
  }

  return `${value.toFixed(0)} C`;
}
