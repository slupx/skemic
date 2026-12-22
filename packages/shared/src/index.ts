export type ProjectRole = 'owner' | 'editor' | 'viewer';

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface SessionResponseDTO {
  user: AuthUserDTO;
  session: {
    id: string;
    expiresAt: string;
  };
}
