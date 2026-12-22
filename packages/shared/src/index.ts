export * from './canvas.js';
export * from './svg-renderer.js';

export type ProjectRole = 'owner' | 'editor' | 'viewer';
export type InviteRole = 'editor' | 'viewer';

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

export interface ProjectSummaryDTO {
  id: string;
  name: string;
  role: ProjectRole;
  ownerId: string;
  ownerName: string;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMemberDTO {
  userId: string;
  name: string;
  maskedEmail: string;
  image: string | null;
  role: ProjectRole;
  joinedAt: string;
}

export interface ProjectInviteDTO {
  id: string;
  projectId: string;
  role: InviteRole;
  token: string;
  createdAt: string;
}

export interface ProjectDetailDTO {
  project: ProjectSummaryDTO;
  members: ProjectMemberDTO[];
  invites: ProjectInviteDTO[];
}

export interface InvitePreviewDTO {
  projectId: string;
  projectName: string;
  role: InviteRole;
  ownerName: string;
  alreadyMember: boolean;
  currentRole: ProjectRole | null;
}

export interface AcceptInviteResponseDTO {
  projectId: string;
  role: ProjectRole;
}
