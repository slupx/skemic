import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AcceptInviteResponseDTO,
  InvitePreviewDTO,
  InviteRole,
  ProjectDetailDTO,
  ProjectInviteDTO,
  ProjectMemberDTO,
  ProjectRole,
  ProjectSummaryDTO,
} from '@skemic/shared';
import { randomBytes } from 'node:crypto';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DRIZZLE_DB } from '../db/database.module.js';
import type { Database } from '../db/index.js';
import { projectInvites, projectMembers, projects, user } from '../db/schema.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_REGEX = /^[A-Za-z0-9_-]{20,128}$/;

const ROLE_WEIGHT: Record<ProjectRole, number> = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

function assertUuid(value: string, label: string): void {
  if (!UUID_REGEX.test(value)) {
    throw new BadRequestException(`Invalid ${label}`);
  }
}

function validateProjectName(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new BadRequestException('Project name must be a string');
  }
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 100) {
    throw new BadRequestException('Project name must be between 1 and 100 characters');
  }
  return trimmed;
}

function validateInviteRole(raw: unknown): InviteRole {
  if (raw !== 'editor' && raw !== 'viewer') {
    throw new BadRequestException('Role must be either "editor" or "viewer"');
  }
  return raw;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

@Injectable()
export class ProjectsService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: Database) {}

  private async getMembership(projectId: string, userId: string): Promise<ProjectRole | null> {
    const rows = await this.db
      .select({ role: projectMembers.role })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
      .limit(1);

    return rows[0]?.role ?? null;
  }

  private async requireRole(
    projectId: string,
    userId: string,
    allowedRoles: ProjectRole[],
  ): Promise<ProjectRole> {
    assertUuid(projectId, 'project ID');
    const role = await this.getMembership(projectId, userId);
    if (!role) {
      throw new NotFoundException('Project not found');
    }
    if (!allowedRoles.includes(role)) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }
    return role;
  }

  async listProjects(userId: string): Promise<ProjectSummaryDTO[]> {
    const memberships = await this.db
      .select({
        id: projects.id,
        name: projects.name,
        ownerId: projects.ownerId,
        ownerName: user.name,
        role: projectMembers.role,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .innerJoin(user, eq(projects.ownerId, user.id))
      .where(eq(projectMembers.userId, userId))
      .orderBy(desc(projects.createdAt));

    if (memberships.length === 0) {
      return [];
    }

    const projectIds = memberships.map((m) => m.id);
    const counts = await this.db
      .select({
        projectId: projectMembers.projectId,
        count: sql<number>`count(*)::int`,
      })
      .from(projectMembers)
      .where(inArray(projectMembers.projectId, projectIds))
      .groupBy(projectMembers.projectId);

    const countMap = new Map(counts.map((c) => [c.projectId, c.count]));

    return memberships.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      ownerId: m.ownerId,
      ownerName: m.ownerName,
      memberCount: countMap.get(m.id) ?? 1,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    }));
  }

  async createProject(userId: string, rawName?: unknown): Promise<ProjectSummaryDTO> {
    const name = rawName === undefined ? 'New Project' : validateProjectName(rawName);

    const [created] = await this.db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          name,
          ownerId: userId,
        })
        .returning();

      await tx.insert(projectMembers).values({
        projectId: project.id,
        userId,
        role: 'owner',
      });

      return [project];
    });

    const [ownerRow] = await this.db
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    return {
      id: created.id,
      name: created.name,
      role: 'owner',
      ownerId: created.ownerId,
      ownerName: ownerRow?.name ?? 'Owner',
      memberCount: 1,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  async getProjectDetail(projectId: string, userId: string): Promise<ProjectDetailDTO> {
    const role = await this.requireRole(projectId, userId, ['owner', 'editor', 'viewer']);

    const [projectRow] = await this.db
      .select({
        id: projects.id,
        name: projects.name,
        ownerId: projects.ownerId,
        ownerName: user.name,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(user, eq(projects.ownerId, user.id))
      .where(eq(projects.id, projectId))
      .limit(1);

    if (!projectRow) {
      throw new NotFoundException('Project not found');
    }

    const memberRows = await this.db
      .select({
        userId: projectMembers.userId,
        name: user.name,
        email: user.email,
        image: user.image,
        role: projectMembers.role,
        joinedAt: projectMembers.createdAt,
      })
      .from(projectMembers)
      .innerJoin(user, eq(projectMembers.userId, user.id))
      .where(eq(projectMembers.projectId, projectId))
      .orderBy(projectMembers.createdAt);

    const members: ProjectMemberDTO[] = memberRows.map((m) => ({
      userId: m.userId,
      name: m.name,
      maskedEmail: maskEmail(m.email),
      image: m.image ?? null,
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
    }));

    let invites: ProjectInviteDTO[] = [];
    if (role === 'owner') {
      const inviteRows = await this.db
        .select({
          id: projectInvites.id,
          projectId: projectInvites.projectId,
          role: projectInvites.role,
          token: projectInvites.token,
          createdAt: projectInvites.createdAt,
        })
        .from(projectInvites)
        .where(and(eq(projectInvites.projectId, projectId), isNull(projectInvites.revokedAt)))
        .orderBy(desc(projectInvites.createdAt));

      invites = inviteRows
        .filter((i): i is typeof i & { role: InviteRole } => i.role !== 'owner')
        .map((i) => ({
          id: i.id,
          projectId: i.projectId,
          role: i.role,
          token: i.token,
          createdAt: i.createdAt.toISOString(),
        }));
    }

    return {
      project: {
        id: projectRow.id,
        name: projectRow.name,
        role,
        ownerId: projectRow.ownerId,
        ownerName: projectRow.ownerName,
        memberCount: members.length,
        createdAt: projectRow.createdAt.toISOString(),
        updatedAt: projectRow.updatedAt.toISOString(),
      },
      members,
      invites,
    };
  }

  async renameProject(
    projectId: string,
    userId: string,
    rawName: unknown,
  ): Promise<ProjectSummaryDTO> {
    const role = await this.requireRole(projectId, userId, ['owner', 'editor']);
    const name = validateProjectName(rawName);

    const [updated] = await this.db
      .update(projects)
      .set({ name, updatedAt: new Date() })
      .where(eq(projects.id, projectId))
      .returning();

    if (!updated) {
      throw new NotFoundException('Project not found');
    }

    const [ownerRow] = await this.db
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, updated.ownerId))
      .limit(1);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId));

    return {
      id: updated.id,
      name: updated.name,
      role,
      ownerId: updated.ownerId,
      ownerName: ownerRow?.name ?? 'Owner',
      memberCount: countRow?.count ?? 1,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async deleteProject(projectId: string, userId: string): Promise<{ deleted: true }> {
    await this.requireRole(projectId, userId, ['owner']);
    await this.db.delete(projects).where(eq(projects.id, projectId));
    return { deleted: true };
  }

  async updateMemberRole(
    projectId: string,
    actorId: string,
    targetUserId: string,
    rawRole: unknown,
  ): Promise<{ userId: string; role: InviteRole }> {
    await this.requireRole(projectId, actorId, ['owner']);
    const nextRole = validateInviteRole(rawRole);

    if (actorId === targetUserId) {
      throw new BadRequestException('Project owner cannot change their own role');
    }

    const existing = await this.getMembership(projectId, targetUserId);
    if (!existing) {
      throw new NotFoundException('Member not found');
    }
    if (existing === 'owner') {
      throw new ForbiddenException('Cannot modify the owner role');
    }

    await this.db
      .update(projectMembers)
      .set({ role: nextRole })
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, targetUserId)));

    return { userId: targetUserId, role: nextRole };
  }

  async removeMember(
    projectId: string,
    actorId: string,
    targetUserId: string,
  ): Promise<{ removed: true }> {
    assertUuid(projectId, 'project ID');
    const actorRole = await this.getMembership(projectId, actorId);
    if (!actorRole) {
      throw new NotFoundException('Project not found');
    }

    const targetRole = await this.getMembership(projectId, targetUserId);
    if (!targetRole) {
      throw new NotFoundException('Member not found');
    }
    if (targetRole === 'owner') {
      throw new BadRequestException('Cannot remove the project owner; delete the project instead');
    }

    const isSelfLeave = actorId === targetUserId;
    if (!isSelfLeave && actorRole !== 'owner') {
      throw new ForbiddenException('Only the project owner can remove other members');
    }

    await this.db
      .delete(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, targetUserId)));

    return { removed: true };
  }

  async createOrRotateInvite(
    projectId: string,
    actorId: string,
    rawRole: unknown,
  ): Promise<ProjectInviteDTO> {
    await this.requireRole(projectId, actorId, ['owner']);
    const role = validateInviteRole(rawRole);
    const token = randomBytes(32).toString('base64url');

    const [created] = await this.db.transaction(async (tx) => {
      // Revoke any existing active link for the same (projectId, role)
      await tx
        .update(projectInvites)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(projectInvites.projectId, projectId),
            eq(projectInvites.role, role),
            isNull(projectInvites.revokedAt),
          ),
        );

      return tx
        .insert(projectInvites)
        .values({
          projectId,
          role,
          token,
          createdById: actorId,
        })
        .returning();
    });

    return {
      id: created.id,
      projectId: created.projectId,
      role,
      token: created.token,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async revokeInvite(
    projectId: string,
    actorId: string,
    inviteId: string,
  ): Promise<{ revoked: true }> {
    await this.requireRole(projectId, actorId, ['owner']);
    assertUuid(inviteId, 'invite ID');

    const updated = await this.db
      .update(projectInvites)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(projectInvites.id, inviteId),
          eq(projectInvites.projectId, projectId),
          isNull(projectInvites.revokedAt),
        ),
      )
      .returning({ id: projectInvites.id });

    if (updated.length === 0) {
      throw new NotFoundException('Invite not found or already revoked');
    }

    return { revoked: true };
  }

  private async findActiveInviteByToken(token: string) {
    if (!TOKEN_REGEX.test(token)) {
      throw new NotFoundException('Invite link is invalid or has been revoked');
    }

    const rows = await this.db
      .select({
        inviteId: projectInvites.id,
        projectId: projectInvites.projectId,
        role: projectInvites.role,
        projectName: projects.name,
        ownerName: user.name,
      })
      .from(projectInvites)
      .innerJoin(projects, eq(projectInvites.projectId, projects.id))
      .innerJoin(user, eq(projects.ownerId, user.id))
      .where(and(eq(projectInvites.token, token), isNull(projectInvites.revokedAt)))
      .limit(1);

    const row = rows[0];
    if (!row || row.role === 'owner') {
      throw new NotFoundException('Invite link is invalid or has been revoked');
    }

    return { ...row, role: row.role as InviteRole };
  }

  async previewInvite(token: string, userId: string): Promise<InvitePreviewDTO> {
    const invite = await this.findActiveInviteByToken(token);
    const currentRole = await this.getMembership(invite.projectId, userId);

    return {
      projectId: invite.projectId,
      projectName: invite.projectName,
      role: invite.role,
      ownerName: invite.ownerName,
      alreadyMember: currentRole !== null,
      currentRole,
    };
  }

  async acceptInvite(token: string, userId: string): Promise<AcceptInviteResponseDTO> {
    const invite = await this.findActiveInviteByToken(token);
    const currentRole = await this.getMembership(invite.projectId, userId);

    if (!currentRole) {
      await this.db
        .insert(projectMembers)
        .values({
          projectId: invite.projectId,
          userId,
          role: invite.role,
        })
        .onConflictDoNothing();

      return { projectId: invite.projectId, role: invite.role };
    }

    // Never downgrade an existing owner or editor; upgrade viewer -> editor if link grants editor
    if (ROLE_WEIGHT[invite.role] > ROLE_WEIGHT[currentRole]) {
      await this.db
        .update(projectMembers)
        .set({ role: invite.role })
        .where(
          and(
            eq(projectMembers.projectId, invite.projectId),
            eq(projectMembers.userId, userId),
          ),
        );
      return { projectId: invite.projectId, role: invite.role };
    }

    return { projectId: invite.projectId, role: currentRole };
  }
}
