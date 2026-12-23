import { HttpErrorResponse } from '@angular/common/http';
import { ApiProblem } from '../models/auth.models';

/** Extrae un mensaje legible de un error HTTP de la API (ProblemDetails). */
export function extractErrorMessage(err: unknown, fallback = 'Ocurrió un error inesperado.'): string {
  if (!(err instanceof HttpErrorResponse)) return fallback;

  if (err.status === 0) return 'No se pudo conectar con el servidor.';
  if (err.status === 429) return 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';

  const problem = err.error as ApiProblem | null;
  if (problem?.errors) {
    const first = Object.values(problem.errors).flat()[0];
    if (first) return first;
  }
  if (problem?.detail) {
    return problem.incidentId ? `${problem.detail} (incidente ${problem.incidentId})` : problem.detail;
  }
  return fallback;
}
