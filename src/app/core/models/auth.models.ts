export interface UserInfo {
  id: number;
  email: string;
  fullName: string;
  mfaEnabled: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface VerifyMfaRequest {
  mfaChallengeToken: string;
  /** Código TOTP de 6 dígitos o código de recuperación. */
  code: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  tokenType: string;
  user: UserInfo;
}

export interface LoginResponse {
  requiresMfa: boolean;
  mfaChallengeToken: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  expiresInSeconds: number | null;
  tokenType: string | null;
  user: UserInfo | null;
}

export interface MfaSetupResponse {
  secret: string;
  otpAuthUri: string;
}

export interface MfaConfirmResponse {
  recoveryCodes: string[];
}

export interface MfaDisableRequest {
  password: string;
  code: string;
}

/** ProblemDetails / ValidationProblemDetails devuelto por la API. */
export interface ApiProblem {
  title?: string;
  status?: number;
  detail?: string;
  incidentId?: string;
  errors?: Record<string, string[]>;
}
