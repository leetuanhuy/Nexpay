export interface User {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role?: string;
  readonly status?: string;
}

